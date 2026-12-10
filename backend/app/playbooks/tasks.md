# Playbook: Engineering Task & Ticket Creation

## Objective
Convert rough engineering notes, bug reports, feature requests, or action items into clean, actionable tasks with clear acceptance criteria and priority.

## Workflow
1. Identify whether the item is a `bug`, `feature`, `tech_debt`, `review`, or `ops` task.
2. Assign a priority (`P0`, `P1`, `P2`, `P3`) based on production impact and urgency.
3. Apply `toolbox/ticket_templates.md` so every task has crisp scope and testable acceptance criteria.
4. Include a `db_actions` entry to insert the task into `tasks`.
5. Run the `tasks` proof checklist from `toolbox/proof_checklists.json` before finalizing output.