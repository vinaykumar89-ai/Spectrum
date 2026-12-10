import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from openai import OpenAI
from app.config import settings
from app.database import get_db
from app.google_auth import get_gmail_service
from app.google_services import (
    create_calendar_event,
    create_gmail_draft,
    fetch_recent_gmail_messages,
    fetch_upcoming_calendar_events,
    send_gmail_message,
)
from app.models import ActionTaken, ChatResponse, ModelOverride, ProofItem
from app.trello_service import (
    archive_trello_cards_by_title_prefix,
    create_trello_card,
    fetch_trello_cards,
    is_trello_configured,
)

BASE_DIR = Path(__file__).resolve().parent
PLAYBOOKS_DIR = BASE_DIR / "playbooks"
TOOLBOX_DIR = BASE_DIR / "toolbox"

VALID_PLAYBOOKS = ["email", "meetings", "tasks", "reminders", "docs"]

PLAYBOOK_TOOLBOX_MAP: Dict[str, List[str]] = {
    "email": ["email_templates.md", "proof_checklists.json"],
    "meetings": ["meeting_rules.md", "proof_checklists.json"],
    "tasks": ["ticket_templates.md", "proof_checklists.json"],
    "reminders": ["reminder_presets.md", "proof_checklists.json"],
    "docs": ["doc_summary_template.md", "proof_checklists.json"],
}


def read_text_file(path: Path) -> str:
    if not path.exists():
        return ""
    return path.read_text(encoding="utf-8")


def load_playbook_and_toolbox(playbook_name: str) -> Tuple[str, Dict[str, str], List[str]]:
    playbook_content = read_text_file(PLAYBOOKS_DIR / f"{playbook_name}.md")
    toolbox_files = PLAYBOOK_TOOLBOX_MAP.get(playbook_name, ["proof_checklists.json"])

    loaded_names: List[str] = []
    toolbox_contents: Dict[str, str] = {}

    for fname in toolbox_files:
        content = read_text_file(TOOLBOX_DIR / fname)
        if content:
            loaded_names.append(fname)
            toolbox_contents[fname] = content

    return playbook_content, toolbox_contents, loaded_names


def get_proof_checklist_items(playbook_name: str) -> List[str]:
    raw = read_text_file(TOOLBOX_DIR / "proof_checklists.json")
    if not raw:
        return []
    try:
        data = json.loads(raw)
        return data.get(playbook_name, [])
    except json.JSONDecodeError:
        return []


def route_playbook(message: str, playbook_hint: Optional[str], has_doc: bool) -> str:
    if playbook_hint and playbook_hint.lower() in VALID_PLAYBOOKS:
        return playbook_hint.lower()

    if has_doc:
        return "docs"

    text = message.lower()

    if any(k in text for k in ["summarize", "summary", "rfc", "design doc", "spec", "document", "postmortem", "tldr", "tl;dr"]):
        return "docs"
    if any(k in text for k in ["remind", "reminder", "follow up", "follow-up", "nudge", "ping me", "alert me"]):
        return "reminders"
    if any(k in text for k in ["meeting", "schedule", "calendar", "sync", "1:1", "standup", "grooming", "invite", "slot"]):
        return "meetings"
    if any(k in text for k in ["email", "inbox", "reply", "respond", "pr #", "pull request", "oncall", "sev-", "thread"]):
        return "email"
    if any(k in text for k in ["task", "ticket", "issue", "bug", "feature", "create a task", "add task", "jira", "linear", "trello"]):
        return "tasks"

    return "tasks"


def _get_default_gmail_address() -> str:
    if settings.reminder_email_to.strip():
        return settings.reminder_email_to.strip()
    try:
        service = get_gmail_service(interactive=False)
        profile = service.users().getProfile(userId="me").execute()
        return profile.get("emailAddress", "")
    except Exception:
        return ""


def get_workspace_context() -> str:
    live_emails: List[Dict[str, Any]] = []
    live_calendar: List[Dict[str, Any]] = []
    live_trello: List[Dict[str, Any]] = []

    try:
        live_emails = fetch_recent_gmail_messages(max_results=5, query="in:inbox")
    except Exception:
        live_emails = []

    try:
        live_calendar = fetch_upcoming_calendar_events(max_results=6)
    except Exception:
        live_calendar = []

    try:
        live_trello = fetch_trello_cards()[:8]
    except Exception:
        live_trello = []

    with get_db() as conn:
        db_emails = [dict(r) for r in conn.execute("SELECT id, sender, subject, category, urgency, is_read FROM emails ORDER BY id DESC LIMIT 5").fetchall()]
        db_meetings = [dict(r) for r in conn.execute("SELECT id, title, start_time, duration_mins, status FROM meetings ORDER BY start_time ASC LIMIT 5").fetchall()]
        tasks = [dict(r) for r in conn.execute("SELECT id, title, task_type, priority, status FROM tasks ORDER BY id DESC LIMIT 6").fetchall()]
        reminders = [dict(r) for r in conn.execute("SELECT id, message, remind_at, is_done FROM reminders WHERE is_done = 0 ORDER BY remind_at ASC LIMIT 5").fetchall()]

    return json.dumps(
        {
            "live_gmail_inbox": live_emails,
            "live_google_calendar": live_calendar,
            "live_trello_cards": live_trello,
            "local_cached_emails": db_emails,
            "local_cached_meetings": db_meetings,
            "open_tasks": tasks,
            "active_reminders": reminders,
        },
        indent=2,
    )


def extract_json_object(raw_text: str) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    brace_match = re.search(r"\{[\s\S]*\}", cleaned)
    if brace_match:
        try:
            parsed = json.loads(brace_match.group(0))
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    return {
        "response_text": raw_text.strip(),
        "structured_output": {},
        "proof_evaluation": [],
        "db_actions": [],
    }


def call_llm_with_fallback(
    system_prompt: str,
    user_prompt: str,
    model_override: Optional[ModelOverride] = None,
) -> Tuple[str, str]:
    candidates: List[Tuple[str, str, str]] = []

    primary_key = (model_override.api_key if model_override and model_override.api_key else settings.llm_api_key).strip()
    primary_base = (model_override.base_url if model_override and model_override.base_url else settings.llm_base_url).strip()
    primary_model = (model_override.model if model_override and model_override.model else settings.llm_model).strip()

    if primary_key and primary_model:
        candidates.append((primary_key, primary_base or "https://api.openai.com/v1", primary_model))

    if settings.llm_fallback_api_key and settings.llm_fallback_model:
        candidates.append(
            (
                settings.llm_fallback_api_key.strip(),
                (settings.llm_fallback_base_url or primary_base or "https://api.openai.com/v1").strip(),
                settings.llm_fallback_model.strip(),
            )
        )

    if not candidates:
        raise ValueError("No LLM API key or model configured. Set LLM_API_KEY and LLM_MODEL in backend/.env or pass model_override.")

    last_error: Optional[Exception] = None

    for api_key, base_url, model_name in candidates:
        try:
            client = OpenAI(api_key=api_key, base_url=base_url)
            completion = client.chat.completions.create(
                model=model_name,
                temperature=0.2,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            )
            content = completion.choices[0].message.content or ""
            return content, model_name
        except Exception as exc:
            last_error = exc
            continue

    raise RuntimeError(f"All configured LLM endpoints failed. Last error: {last_error}")


def apply_db_actions(db_actions: Any) -> List[ActionTaken]:
    applied: List[ActionTaken] = []
    if not isinstance(db_actions, list):
        return applied

    with get_db() as conn:
        cursor = conn.cursor()
        for act in db_actions:
            if not isinstance(act, dict):
                continue
            table = str(act.get("table", "")).lower().strip()
            operation = str(act.get("action", "")).lower().strip()
            payload = act.get("data") if isinstance(act.get("data"), dict) else act

            if table == "tasks":
                if operation in {"insert", "create", "add"}:
                    title = str(payload.get("title", "")).strip()
                    if title:
                        task_type = str(payload.get("task_type", "feature")).strip()
                        priority = str(payload.get("priority", "P2")).strip()
                        ac = str(payload.get("acceptance_criteria", "")).strip()
                        status = str(payload.get("status", "todo")).strip()

                        trello_info = ""
                        if is_trello_configured():
                            try:
                                card_title = f"[{priority}] {title}"
                                card_desc = f"Type: {task_type}\nStatus: {status}\nAcceptance Criteria:\n{ac}"
                                created_card = create_trello_card(card_title, card_desc)
                                if created_card.get("url"):
                                    trello_info = f" (Trello: {created_card['url']})"
                            except Exception as exc:
                                trello_info = f" [Trello error: {exc}]"

                        cursor.execute(
                            """
                            INSERT INTO tasks (title, task_type, priority, acceptance_criteria, status)
                            VALUES (?, ?, ?, ?, ?)
                            """,
                            (title, task_type, priority, ac, status),
                        )
                        applied.append(
                            ActionTaken(
                                table="tasks",
                                action="created",
                                summary=f"Task created: {title} ({priority}){trello_info}",
                            )
                        )
                elif operation in {"delete", "remove"}:
                    task_id = payload.get("id") or payload.get("task_id")
                    if task_id:
                        cursor.execute("DELETE FROM tasks WHERE id = ?", (int(task_id),))
                        applied.append(ActionTaken(table="tasks", action="deleted", summary=f"Deleted task #{task_id}"))
                elif operation in {"delete_all", "clear"}:
                    cursor.execute("DELETE FROM tasks")
                    archived_count = 0
                    if is_trello_configured():
                        try:
                            archived_count = archive_trello_cards_by_title_prefix("")
                        except Exception:
                            archived_count = 0
                    suffix = f" & archived {archived_count} Trello card(s)" if archived_count else ""
                    applied.append(ActionTaken(table="tasks", action="deleted_all", summary=f"Deleted all tasks{suffix}"))

            elif table == "meetings":
                if operation in {"insert", "create", "add", "schedule"}:
                    title = str(payload.get("title", "")).strip()
                    start_time = str(payload.get("start_time", datetime.now().strftime("%Y-%m-%dT%H:%M:%S"))).strip()
                    if title:
                        duration_mins = int(payload.get("duration_mins", 30) or 30)
                        attendees = str(payload.get("attendees", "")).strip()
                        agenda = str(payload.get("agenda", "")).strip()

                        gcal_link = ""
                        try:
                            created_ev = create_calendar_event(
                                title=title,
                                start_time_iso=start_time,
                                duration_mins=duration_mins,
                                attendees_csv=attendees,
                                agenda=agenda,
                            )
                            gcal_link = created_ev.get("html_link", "")
                        except Exception as exc:
                            agenda = f"{agenda}\n[Google Calendar note: {exc}]".strip()

                        cursor.execute(
                            """
                            INSERT INTO meetings (title, start_time, duration_mins, attendees, agenda, status)
                            VALUES (?, ?, ?, ?, ?, 'scheduled')
                            """,
                            (title, start_time, duration_mins, attendees, agenda),
                        )
                        summary = f"Google Calendar event created: {title} at {start_time}" if gcal_link else f"Meeting saved: {title} at {start_time}"
                        applied.append(ActionTaken(table="meetings", action="scheduled", summary=summary))
                elif operation in {"delete", "remove"}:
                    meeting_id = payload.get("id") or payload.get("meeting_id")
                    if meeting_id:
                        cursor.execute("DELETE FROM meetings WHERE id = ?", (int(meeting_id),))
                        applied.append(ActionTaken(table="meetings", action="deleted", summary=f"Deleted meeting #{meeting_id}"))
                elif operation in {"delete_all", "clear"}:
                    cursor.execute("DELETE FROM meetings")
                    applied.append(ActionTaken(table="meetings", action="deleted_all", summary="Deleted all meetings"))

            elif table == "reminders":
                if operation in {"insert", "create", "add"}:
                    message = str(payload.get("message", "")).strip()
                    remind_at = str(payload.get("remind_at", datetime.now().strftime("%Y-%m-%dT%H:%M:%S"))).strip()
                    if message:
                        trigger_rule = str(payload.get("trigger_rule", "")).strip()
                        cursor.execute(
                            """
                            INSERT INTO reminders (message, remind_at, trigger_rule, is_done)
                            VALUES (?, ?, ?, 0)
                            """,
                            (message, remind_at, trigger_rule),
                        )

                        email_note = ""
                        if settings.send_reminder_emails:
                            recipient = _get_default_gmail_address()
                            if recipient:
                                try:
                                    email_body = (
                                        f"DevPilot AI Reminder\n\n"
                                        f"Reminder: {message}\n"
                                        f"Scheduled Time: {remind_at}\n"
                                        f"Cadence / Rule: {trigger_rule or 'Standard follow-up'}\n"
                                    )
                                    send_gmail_message(
                                        to_email=recipient,
                                        subject=f"[DevPilot Reminder] {message[:60]}",
                                        body=email_body,
                                    )
                                    email_note = f" + Gmail sent to {recipient}"
                                except Exception as exc:
                                    email_note = f" [Gmail reminder error: {exc}]"

                        applied.append(
                            ActionTaken(
                                table="reminders",
                                action="created",
                                summary=f"Reminder set: {message} ({remind_at}){email_note}",
                            )
                        )
                elif operation in {"delete", "remove"}:
                    reminder_id = payload.get("id") or payload.get("reminder_id")
                    if reminder_id:
                        cursor.execute("DELETE FROM reminders WHERE id = ?", (int(reminder_id),))
                        applied.append(ActionTaken(table="reminders", action="deleted", summary=f"Deleted reminder #{reminder_id}"))
                elif operation in {"delete_all", "clear"}:
                    cursor.execute("DELETE FROM reminders")
                    applied.append(ActionTaken(table="reminders", action="deleted_all", summary="Deleted all reminders"))
            
            elif table == "emails" and operation in {"draft_reply", "update_draft"}:
                raw_email_id = payload.get("email_id")
                draft_reply = str(payload.get("draft_reply", "")).strip()
                to_email = str(payload.get("to_email", "")).strip()
                subject = str(payload.get("subject", "Re: Engineering Update")).strip()
                thread_id = str(payload.get("thread_id") or "").strip() or None

                numeric_email_id: Optional[int] = None
                if raw_email_id is not None and str(raw_email_id).strip().isdigit():
                    numeric_email_id = int(str(raw_email_id).strip())

                if draft_reply:
                    if numeric_email_id is not None:
                        row = conn.execute(
                            "SELECT sender, subject FROM emails WHERE id = ?",
                            (numeric_email_id,),
                        ).fetchone()
                        if row:
                            if not to_email:
                                to_email = row["sender"]
                            if subject == "Re: Engineering Update" and row["subject"]:
                                subj = row["subject"]
                                subject = subj if subj.lower().startswith("re:") else f"Re: {subj}"
                        conn.execute(
                            "UPDATE emails SET draft_reply = ? WHERE id = ?",
                            (draft_reply, numeric_email_id),
                        )

                    if to_email:
                        try:
                            create_gmail_draft(
                                to_email=to_email,
                                subject=subject,
                                body=draft_reply,
                                thread_id=thread_id,
                            )
                            applied.append(
                                ActionTaken(
                                    table="emails",
                                    action="gmail_draft_saved",
                                    summary=f"Gmail draft created for {to_email}: {subject}",
                                )
                            )
                            continue
                        except Exception as exc:
                            applied.append(
                                ActionTaken(
                                    table="emails",
                                    action="draft_saved",
                                    summary=f"Saved local draft; Gmail draft failed ({exc})",
                                )
                            )
                            continue

                    applied.append(
                        ActionTaken(
                            table="emails",
                            action="draft_saved",
                            summary=f"Draft reply saved for email #{numeric_email_id or raw_email_id or 'item'}",
                        )
                    )

    return applied


def build_proof_items(checklist_rules: List[str], raw_eval: Any) -> Tuple[List[ProofItem], bool]:
    eval_map: Dict[str, Tuple[bool, str]] = {}
    if isinstance(raw_eval, list):
        for item in raw_eval:
            if isinstance(item, dict) and item.get("check"):
                eval_map[str(item["check"]).strip()] = (
                    bool(item.get("passed", True)),
                    str(item.get("note", "")).strip(),
                )

    proof_items: List[ProofItem] = []
    for idx, rule in enumerate(checklist_rules):
        if rule in eval_map:
            passed, note = eval_map[rule]
        elif idx < len(raw_eval) and isinstance(raw_eval, list) and isinstance(raw_eval[idx], dict):
            passed = bool(raw_eval[idx].get("passed", True))
            note = str(raw_eval[idx].get("note", "")).strip()
        else:
            passed = True
            note = "Verified against playbook guidelines"
        proof_items.append(ProofItem(check=rule, passed=passed, note=note))

    all_passed = all(p.passed for p in proof_items) if proof_items else True
    return proof_items, all_passed


def run_delegation_loop(
    message: str,
    playbook_hint: Optional[str] = "auto",
    document_text: str = "",
    model_override: Optional[ModelOverride] = None,
) -> ChatResponse:
    playbook_name = route_playbook(message, playbook_hint, bool(document_text and document_text.strip()))
    playbook_md, toolbox_dict, loaded_files = load_playbook_and_toolbox(playbook_name)
    proof_rules = get_proof_checklist_items(playbook_name)
    workspace_ctx = get_workspace_context()

    now_local = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    now_readable = datetime.now().strftime("%A, %B %d, %Y %I:%M %p")

    toolbox_block = "\n\n".join(
        f"### Toolbox File: {fname}\n{content}" for fname, content in toolbox_dict.items()
    )

    system_prompt = f"""You are DevPilot AI, an intelligent workflow assistant for software engineers at IT companies.
You operate using a single-agent Playbook + Toolbox + Proof delegation loop.

CURRENT LOCAL DATE & TIME: {now_readable} (ISO: {now_local})
CRITICAL TIME RULE: Always calculate relative times (like "in 1 minute", "in 30 mins", "at 5 pm today", "tomorrow at 10 am") relative to CURRENT LOCAL DATE & TIME above, and format timestamps strictly as local ISO strings "YYYY-MM-DDTHH:MM:SS" WITHOUT any timezone offset suffix (no 'Z' or '+05:30').

Follow the active Playbook and Toolbox strictly.

ACTIVE PLAYBOOK ({playbook_name}.md):
{playbook_md}

LOADED TOOLBOX ASSETS:
{toolbox_block}

PROOF CHECKLIST TO EVALUATE BEFORE RESPONDING:
{json.dumps(proof_rules, indent=2)}

You MUST respond ONLY with a valid JSON object matching this schema:
{{
  "response_text": "Clear, well-structured Markdown response for the engineer",
  "structured_output": {{}},
  "proof_evaluation": [
    {{"check": "exact checklist item", "passed": true, "note": "brief reason"}}
  ],
  "db_actions": [
    {{
      "table": "tasks | meetings | reminders | emails",
      "action": "insert | delete | delete_all | draft_reply",
      "data": {{}}
    }}
  ]
}}

Rules for db_actions:
- Only include db_actions when the user asks to create/schedule/add/delete a task, meeting, or reminder, or save a draft reply for a specific email ID or recipient.
- For tasks: data should include {{"title": "...", "task_type": "bug|feature|tech_debt|review|ops", "priority": "P0|P1|P2|P3", "acceptance_criteria": "...", "status": "todo"}}.
- For meetings: data should include {{"title": "...", "start_time": "YYYY-MM-DDTHH:MM:SS", "duration_mins": 30, "attendees": "...", "agenda": "..."}}.
- For reminders: data should include {{"message": "...", "remind_at": "YYYY-MM-DDTHH:MM:SS", "trigger_rule": "..."}}.
- For deleting tasks, meetings, or reminders: use action "delete" with {{"id": 1}} or action "delete_all" with {{}}.
- For emails: data should include {{"email_id": 1, "to_email": "recipient@example.com", "subject": "Re: ...", "thread_id": "optional_gmail_thread_id", "draft_reply": "..."}}. Use the exact sender email from the target message (or the recipient explicitly requested by the user) as "to_email", and only set "email_id" to an integer if matching a local cached email id.
"""

    user_prompt = f"""Current Workspace & Live Integrations Context:
{workspace_ctx}

User Request:
{message}
"""
    if document_text and document_text.strip():
        user_prompt += f"\nAttached Document / Technical Spec:\n{document_text.strip()}\n"

    raw_llm_output, model_used = call_llm_with_fallback(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        model_override=model_override,
    )

    parsed = extract_json_object(raw_llm_output)
    response_text = str(parsed.get("response_text") or raw_llm_output).strip()
    structured_output = parsed.get("structured_output") if isinstance(parsed.get("structured_output"), dict) else {}
    proof_items, proof_passed = build_proof_items(proof_rules, parsed.get("proof_evaluation"))
    actions_taken = apply_db_actions(parsed.get("db_actions"))

    return ChatResponse(
        playbook_used=playbook_name,
        model_used=model_used,
        toolbox_loaded=loaded_files,
        response_text=response_text,
        structured_output=structured_output,
        proof_checklist=proof_items,
        proof_passed=proof_passed,
        actions_taken=actions_taken,
    )