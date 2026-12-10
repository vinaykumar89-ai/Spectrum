import base64
from datetime import datetime, timedelta
from email.message import EmailMessage
from typing import Any, Dict, List, Optional
from app.google_auth import get_calendar_service, get_gmail_service


def _extract_plain_body(payload: Dict[str, Any]) -> str:
    """Recursively extracts plain-text body from a Gmail message payload."""
    if not payload:
        return ""

    mime_type = payload.get("mimeType", "")
    body_data = (payload.get("body") or {}).get("data")
    if mime_type == "text/plain" and body_data:
        return base64.urlsafe_b64decode(body_data).decode("utf-8", errors="replace").strip()

    for part in payload.get("parts") or []:
        text = _extract_plain_body(part)
        if text:
            return text

    if body_data:
        return base64.urlsafe_b64decode(body_data).decode("utf-8", errors="replace").strip()

    return ""


def fetch_recent_gmail_messages(max_results: int = 8, query: str = "in:inbox") -> List[Dict[str, Any]]:
    """Fetches recent emails from the authenticated user's Gmail inbox."""
    service = get_gmail_service(interactive=False)
    listed = service.users().messages().list(userId="me", q=query, maxResults=max_results).execute()
    messages = listed.get("messages", [])

    results: List[Dict[str, Any]] = []
    for item in messages:
        msg = service.users().messages().get(userId="me", id=item["id"], format="full").execute()
        headers = {h["name"].lower(): h["value"] for h in (msg.get("payload", {}).get("headers") or [])}
        label_ids = msg.get("labelIds") or []

        body_text = _extract_plain_body(msg.get("payload") or {})
        snippet = msg.get("snippet", "")

        results.append(
            {
                "gmail_id": msg["id"],
                "thread_id": msg.get("threadId", ""),
                "sender": headers.get("from", "Unknown"),
                "subject": headers.get("subject", "(No Subject)"),
                "date": headers.get("date", ""),
                "snippet": snippet,
                "body": (body_text or snippet)[:1500],
                "is_read": 0 if "UNREAD" in label_ids else 1,
            }
        )
    return results


def create_gmail_draft(to_email: str, subject: str, body: str, thread_id: Optional[str] = None) -> Dict[str, Any]:
    """Creates a draft in the user's real Gmail Drafts folder."""
    service = get_gmail_service(interactive=False)
    message = EmailMessage()
    message.set_content(body)
    message["To"] = to_email
    message["Subject"] = subject

    raw = base64.urlsafe_b64encode(message.as_bytes()).decode("utf-8")
    draft_body: Dict[str, Any] = {"message": {"raw": raw}}
    if thread_id:
        draft_body["message"]["threadId"] = thread_id

    draft = service.users().drafts().create(userId="me", body=draft_body).execute()
    return {"draft_id": draft.get("id"), "to": to_email, "subject": subject}


def send_gmail_message(to_email: str, subject: str, body: str, thread_id: Optional[str] = None) -> Dict[str, Any]:
    """Sends an email via the user's real Gmail account."""
    service = get_gmail_service(interactive=False)
    message = EmailMessage()
    message.set_content(body)
    message["To"] = to_email
    message["Subject"] = subject

    raw = base64.urlsafe_b64encode(message.as_bytes()).decode("utf-8")
    send_body: Dict[str, Any] = {"raw": raw}
    if thread_id:
        send_body["threadId"] = thread_id

    sent = service.users().messages().send(userId="me", body=send_body).execute()
    return {"message_id": sent.get("id"), "to": to_email, "subject": subject}


def fetch_upcoming_calendar_events(max_results: int = 10) -> List[Dict[str, Any]]:
    """Fetches upcoming events from the user's primary Google Calendar."""
    service = get_calendar_service(interactive=False)
    now_iso = datetime.utcnow().isoformat() + "Z"
    events_result = (
        service.events()
        .list(
            calendarId="primary",
            timeMin=now_iso,
            maxResults=max_results,
            singleEvents=True,
            orderBy="startTime",
        )
        .execute()
    )

    events: List[Dict[str, Any]] = []
    for ev in events_result.get("items", []):
        start = ev.get("start", {}).get("dateTime") or ev.get("start", {}).get("date") or ""
        end = ev.get("end", {}).get("dateTime") or ev.get("end", {}).get("date") or ""
        attendees = ", ".join(a.get("email", "") for a in (ev.get("attendees") or []) if a.get("email"))
        events.append(
            {
                "google_event_id": ev.get("id", ""),
                "title": ev.get("summary", "(Untitled Event)"),
                "start_time": start,
                "end_time": end,
                "attendees": attendees,
                "agenda": ev.get("description", ""),
                "html_link": ev.get("htmlLink", ""),
            }
        )
    return events


def create_calendar_event(
    title: str,
    start_time_iso: str,
    duration_mins: int = 30,
    attendees_csv: str = "",
    agenda: str = "",
    timezone_str: str = "Asia/Kolkata",
) -> Dict[str, Any]:
    """Creates a real event on the user's primary Google Calendar."""
    service = get_calendar_service(interactive=False)

    clean_start = start_time_iso.replace("Z", "").split("+")[0]
    start_dt = datetime.fromisoformat(clean_start)
    end_dt = start_dt + timedelta(minutes=int(duration_mins or 30))

    event_body: Dict[str, Any] = {
        "summary": title,
        "description": agenda,
        "start": {"dateTime": start_dt.strftime("%Y-%m-%dT%H:%M:%S"), "timeZone": timezone_str},
        "end": {"dateTime": end_dt.strftime("%Y-%m-%dT%H:%M:%S"), "timeZone": timezone_str},
    }

    emails = [e.strip() for e in attendees_csv.split(",") if "@" in e]
    if emails:
        event_body["attendees"] = [{"email": e} for e in emails]

    created = service.events().insert(calendarId="primary", body=event_body).execute()
    return {
        "google_event_id": created.get("id"),
        "title": created.get("summary"),
        "start_time": start_dt.strftime("%Y-%m-%dT%H:%M:%S"),
        "html_link": created.get("htmlLink", ""),
    }