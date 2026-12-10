from app.database import get_db


def seed_database() -> None:
    with get_db() as conn:
        cursor = conn.cursor()

        email_count = cursor.execute("SELECT COUNT(*) FROM emails").fetchone()[0]
        if email_count == 0:
            sample_emails = [
                (
                    "ananya.sharma@company.com",
                    "PR #418 Review Needed: Auth Token Refresh Race Condition",
                    "Hey, PR #418 fixes the token refresh race condition when multiple requests 401 simultaneously. Release freeze is tomorrow at 5 PM—can you review before noon?",
                    "pr_review",
                    "high",
                    0,
                    "",
                ),
                (
                    "oncall-alerts@company.com",
                    "[SEV-2] Payment Webhook Consumer Lag > 120s in prod-us-east",
                    "Consumer group pay-webhook-workers hit 145s lag for 6 minutes after deploy v2.14.3. Error rate on /webhooks/stripe rose to 1.8%. Needs triage.",
                    "incident",
                    "urgent",
                    0,
                    "",
                ),
                (
                    "rohan.menon@company.com",
                    "Sprint 24 Scope Check: Redis Caching for Search API",
                    "Product wants search p95 under 180ms before sprint demo on Friday. Adding Redis cache + invalidation hooks wasn't originally estimated in Sprint 24.",
                    "scope_change",
                    "normal",
                    0,
                    "",
                ),
            ]
            cursor.executemany(
                """
                INSERT INTO emails (sender, subject, body, category, urgency, is_read, draft_reply)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                sample_emails,
            )

        meeting_count = cursor.execute("SELECT COUNT(*) FROM meetings").fetchone()[0]
        if meeting_count == 0:
            sample_meetings = [
                (
                    "Backend Architecture Sync: Rate Limiter Design",
                    "2026-12-10T11:00:00",
                    30,
                    "ananya.sharma@company.com, rohan.menon@company.com",
                    "Compare sliding-window Lua script vs token bucket for API gateway.",
                    "scheduled",
                ),
                (
                    "1:1 with Engineering Manager",
                    "2026-12-10T16:30:00",
                    30,
                    "vikram.rao@company.com",
                    "Sprint 24 blockers, Q1 tech debt allocation, and career goals.",
                    "scheduled",
                ),
            ]
            cursor.executemany(
                """
                INSERT INTO meetings (title, start_time, duration_mins, attendees, agenda, status)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                sample_meetings,
            )

        task_count = cursor.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
        if task_count == 0:
            sample_tasks = [
                (
                    "Add idempotency key check on /webhooks/stripe handler",
                    "bug",
                    "P0",
                    "Duplicate webhook deliveries with same event.id return 200 without double-charging.",
                    "in_progress",
                ),
                (
                    "Write integration tests for refresh-token mutex lock",
                    "feature",
                    "P1",
                    "Concurrent 401 responses trigger only one refresh call and replay queued requests.",
                    "todo",
                ),
            ]
            cursor.executemany(
                """
                INSERT INTO tasks (title, task_type, priority, acceptance_criteria, status)
                VALUES (?, ?, ?, ?, ?)
                """,
                sample_tasks,
            )

        reminder_count = cursor.execute("SELECT COUNT(*) FROM reminders").fetchone()[0]
        if reminder_count == 0:
            sample_reminders = [
                (
                    "Follow up on PR #418 review before 12:00 PM freeze window",
                    "2026-12-10T11:30:00",
                    "PR review SLA check",
                    0,
                ),
                (
                    "Verify webhook consumer lag stays < 10s after hotfix",
                    "2026-12-10T14:00:00",
                    "Post-incident monitor check",
                    0,
                ),
            ]
            cursor.executemany(
                """
                INSERT INTO reminders (message, remind_at, trigger_rule, is_done)
                VALUES (?, ?, ?, ?)
                """,
                sample_reminders,
            )