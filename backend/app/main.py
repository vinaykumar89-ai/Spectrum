import io
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader

from app.google_services import fetch_recent_gmail_messages, fetch_upcoming_calendar_events
from app.config import settings
from app.database import get_db, init_db
from app.models import (
    ChatRequest,
    ChatResponse,
    MeetingCreate,
    PlaybookUpdateRequest,
    ReminderCreate,
    TaskCreate,
)
from app.orchestrator import PLAYBOOKS_DIR, TOOLBOX_DIR, VALID_PLAYBOOKS, run_delegation_loop
from app.seed_data import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    seed_database()
    yield


app = FastAPI(title="DevPilot AI — Playbook-Driven SWE Assistant", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "default_model": settings.llm_model,
        "default_base_url": settings.llm_base_url,
    }


@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest):
    try:
        return run_delegation_loop(
            message=req.message,
            playbook_hint=req.playbook_hint,
            document_text=req.document_text or "",
            model_override=req.model_override,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/upload-doc")
async def upload_document(file: UploadFile = File(...)):
    filename = (file.filename or "").lower()
    raw_bytes = await file.read()

    if filename.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(raw_bytes))
            pages = [page.extract_text() or "" for page in reader.pages]
            extracted = "\n\n".join(pages).strip()
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Failed to parse PDF: {exc}") from exc
    else:
        extracted = raw_bytes.decode("utf-8", errors="replace").strip()

    if not extracted:
        raise HTTPException(status_code=400, detail="Uploaded file appears empty or unreadable.")

    return {
        "filename": file.filename,
        "characters": len(extracted),
        "text": extracted[:25000],
    }


# --- Emails ---
@app.get("/api/emails")
def list_emails():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM emails ORDER BY id DESC").fetchall()
        return {"emails": [dict(r) for r in rows]}


@app.post("/api/emails/{email_id}/mark-read")
def mark_email_read(email_id: int):
    with get_db() as conn:
        cur = conn.execute("UPDATE emails SET is_read = 1 WHERE id = ?", (email_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Email not found")
    return {"status": "ok", "email_id": email_id}


# --- Tasks ---
@app.get("/api/tasks")
def list_tasks():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM tasks ORDER BY id DESC").fetchall()
        return {"tasks": [dict(r) for r in rows]}


@app.post("/api/tasks")
def create_task(task: TaskCreate):
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO tasks (title, task_type, priority, acceptance_criteria, status)
            VALUES (?, ?, ?, ?, ?)
            """,
            (task.title, task.task_type, task.priority, task.acceptance_criteria, task.status),
        )
        return {"id": cur.lastrowid, "status": "created"}


@app.patch("/api/tasks/{task_id}/toggle")
def toggle_task(task_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT status FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Task not found")
        next_status = "done" if row["status"] != "done" else "todo"
        conn.execute("UPDATE tasks SET status = ? WHERE id = ?", (next_status, task_id))
    return {"id": task_id, "status": next_status}


# --- Meetings ---
@app.get("/api/meetings")
def list_meetings():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM meetings ORDER BY start_time ASC").fetchall()
        return {"meetings": [dict(r) for r in rows]}


@app.post("/api/meetings")
def create_meeting(meeting: MeetingCreate):
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO meetings (title, start_time, duration_mins, attendees, agenda, status)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (meeting.title, meeting.start_time, meeting.duration_mins, meeting.attendees, meeting.agenda, meeting.status),
        )
        return {"id": cur.lastrowid, "status": "scheduled"}


# --- Reminders ---
@app.get("/api/reminders")
def list_reminders():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM reminders ORDER BY remind_at ASC").fetchall()
        return {"reminders": [dict(r) for r in rows]}


@app.post("/api/reminders")
def create_reminder(reminder: ReminderCreate):
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO reminders (message, remind_at, trigger_rule, is_done)
            VALUES (?, ?, ?, 0)
            """,
            (reminder.message, reminder.remind_at, reminder.trigger_rule),
        )
        return {"id": cur.lastrowid, "status": "created"}


@app.patch("/api/reminders/{reminder_id}/toggle")
def toggle_reminder(reminder_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT is_done FROM reminders WHERE id = ?", (reminder_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Reminder not found")
        next_done = 0 if row["is_done"] else 1
        conn.execute("UPDATE reminders SET is_done = ? WHERE id = ?", (next_done, reminder_id))
    return {"id": reminder_id, "is_done": next_done}


# --- Playbooks & Toolbox Inspector ---
@app.get("/api/playbooks")
def get_playbooks():
    playbooks = []
    for name in VALID_PLAYBOOKS:
        p_path = PLAYBOOKS_DIR / f"{name}.md"
        playbooks.append(
            {
                "name": name,
                "content": p_path.read_text(encoding="utf-8") if p_path.exists() else "",
            }
        )

    toolbox = []
    if TOOLBOX_DIR.exists():
        for file_path in sorted(TOOLBOX_DIR.iterdir()):
            if file_path.is_file():
                toolbox.append(
                    {
                        "filename": file_path.name,
                        "content": file_path.read_text(encoding="utf-8"),
                    }
                )

    return {"playbooks": playbooks, "toolbox": toolbox}


@app.put("/api/playbooks/{name}")
def update_playbook(name: str, payload: PlaybookUpdateRequest):
    if name not in VALID_PLAYBOOKS:
        raise HTTPException(status_code=404, detail="Playbook not found")
    target: Path = PLAYBOOKS_DIR / f"{name}.md"
    target.write_text(payload.content, encoding="utf-8")
    return {"status": "updated", "name": name}




@app.post("/api/sync/gmail")
def sync_gmail(limit: int = 8):
    try:
        live_msgs = fetch_recent_gmail_messages(max_results=limit, query="in:inbox")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gmail sync failed: {exc}")

    with get_db() as conn:
        for m in live_msgs:
            existing = conn.execute(
                "SELECT id FROM emails WHERE subject = ? AND sender = ?",
                (m["subject"], m["sender"]),
            ).fetchone()
            if not existing:
                conn.execute(
                    """
                    INSERT INTO emails (sender, subject, body, category, urgency, is_read)
                    VALUES (?, ?, ?, 'general', 'medium', ?)
                    """,
                    (m["sender"], m["subject"], m["body"], m["is_read"]),
                )
        emails = [dict(r) for r in conn.execute("SELECT * FROM emails ORDER BY id DESC").fetchall()]
    return {"synced": len(live_msgs), "emails": emails}


@app.post("/api/sync/calendar")
def sync_calendar(limit: int = 10):
    try:
        live_events = fetch_upcoming_calendar_events(max_results=limit)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Calendar sync failed: {exc}")

    with get_db() as conn:
        for ev in live_events:
            existing = conn.execute(
                "SELECT id FROM meetings WHERE title = ? AND start_time = ?",
                (ev["title"], ev["start_time"]),
            ).fetchone()
            if not existing:
                conn.execute(
                    """
                    INSERT INTO meetings (title, start_time, duration_mins, attendees, agenda, status)
                    VALUES (?, ?, 30, ?, ?, 'scheduled')
                    """,
                    (ev["title"], ev["start_time"], ev["attendees"], ev["agenda"]),
                )
        meetings = [dict(r) for r in conn.execute("SELECT * FROM meetings ORDER BY start_time ASC").fetchall()]
    return {"synced": len(live_events), "meetings": meetings}