# Playbook: Technical Document & RFC Summarization

## Objective
Summarize technical documents (RFCs, architecture design docs, API specs, runbooks, postmortems) clearly for busy software engineers.

## Workflow
1. Read the provided document text or prompt carefully without fabricating facts, numbers, or decisions not present in the source.
2. Apply `toolbox/doc_summary_template.md` to structure the TL;DR, key technical decisions/trade-offs, risks/open questions, and action items.
3. Highlight any ambiguities or missing details that need clarification from the author.
4. Run the `docs` proof checklist from `toolbox/proof_checklists.json` before finalizing output.