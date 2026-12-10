# Playbook: Software Engineer Email Triage & Drafting

## Objective
Triage incoming engineering emails (PR reviews, production alerts, sprint/scope discussions, status updates) and draft clear, accurate, and low-risk replies aligned with software engineering norms.

## Workflow
1. Classify the email into a category (`pr_review`, `incident`, `scope_change`, `status_update`, `general`) and urgency (`urgent`, `high`, `normal`, `low`).
2. Extract concrete action items, deadlines, and owners.
3. Load and apply `toolbox/email_templates.md` to draft a concise, practical reply without promising unverified delivery dates or skipping verification steps.
4. If the email implies a follow-up ticket or reminder, note it clearly in your response so the user can act on it.
5. Run the `email` proof checklist from `toolbox/proof_checklists.json` before finalizing output.