# Playbook: Engineering Meeting Scheduling & Prep

## Objective
Schedule, reschedule, or prepare agendas for software engineering meetings (architecture syncs, 1:1s, sprint grooming, incident reviews) while respecting focus blocks and calendar conflicts.

## Workflow
1. Inspect existing scheduled meetings and apply `toolbox/meeting_rules.md`.
2. Avoid scheduling over existing meetings or deep-focus blocks unless explicitly overridden by the user.
3. Include clear attendees, duration, start time, and a focused technical agenda.
4. When scheduling a new meeting, include a `db_actions` entry to insert it into `meetings`.
5. Run the `meetings` proof checklist from `toolbox/proof_checklists.json` before finalizing output.