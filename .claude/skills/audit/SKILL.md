---
name: audit
description: Audits the whole repo, or named aspects of it, with every checker and no edits, and returns one ranked list of findings to choose from. Use when asked for an audit or a review with no change in hand.
argument-hint: "[aspects, such as ux,security; empty for all]"
---

Audit the repo as it stands. Aspects: $ARGUMENTS (empty means all).

1. Run the `pipeline` skill with `--all --check-only`, and `--only <aspects>`
   when some are named. The scope is the repo, so tell each checker to judge
   what is there, not a diff. No fixer runs.
2. At `TRIAGE`, open the code behind each finding. Drop what you cannot
   confirm, join the ones with one cause, and rank: P1 wrong or broken for a
   reader, P2 hard to use or likely to break, P3 polish. Mark each that needs a
   decision or a human source.
3. Report the list with file, line and smallest fix, P1 first, and ask which
   to do. Each group chosen goes through the `task` skill.
