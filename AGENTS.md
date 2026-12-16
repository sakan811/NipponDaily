# AGENTS.md

`CLAUDE.md` is the single source of truth for all agents working in **NipponDaily**.
Read `CLAUDE.md` first before making any change.

## Adapting `.claude/` for Other Agent Brands

- **Rules, commands, memory caps, and doc pointers:** defined once in `CLAUDE.md` (and `data/CLAUDE.md`, `shared/CLAUDE.md` when working in those folders).
- **Reviewers, fixers, and workflows:** defined in `.claude/README.md`, `.claude/agent-protocol.md`, `.claude/agents/*.md`, and `.claude/commands/*.md`. Non-Claude agents should adapt those roles, checklists, and verdict formats rather than duplicating them.
- **Token efficiency:** `.ignore` and `.aiignore` exclude generated `data/words/`, `data/reference/`, and binary assets from default search. Query generated JSON with `rg --no-ignore` or `grep` instead of reading files whole.
