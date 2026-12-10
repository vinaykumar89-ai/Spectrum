# Playbook: Engineering Reminders & Follow-Ups

## Objective
Create timely reminders for code reviews, post-deploy checks, release freezes, and follow-ups so nothing slips through the cracks.

## Workflow
1. Parse the reminder message, target time (`remind_at`), and trigger context.
2. Apply `toolbox/reminder_presets.md` to suggest or align with standard engineering follow-up cadences when no exact time is given.
3. Include a `db_actions` entry to insert the reminder into `reminders`.
4. Run the `reminders` proof checklist from `toolbox/proof_checklists.json` before finalizing output.