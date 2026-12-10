# Email Templates & Guardrails (SWE)

## Guardrails
- Never promise exact delivery times for code changes or fixes that haven't been tested/verified.
- Keep replies direct, respectful, and scannable.
- Flag production risk or timeline trade-offs transparently.

## Templates

### PR Review Response
"Thanks for the context. I'll review PR #<id> focusing on <key_area> and share feedback before <time_or_window>. Let me know if there are any specific edge cases or migration risks I should prioritize."

### Incident / Alert Triage
"Acknowledged. Investigating <service/symptom> now—checking recent deploys, logs, and metrics first. Will post an update in <short_interval> with current findings and mitigation status."

### Scope / Timeline Trade-off
"To hit <target_date> reliably, taking on <new_scope> would require either moving <existing_item> out of scope or adjusting the deadline. Happy to sync briefly on priority order."