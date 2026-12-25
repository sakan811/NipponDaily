# AGENTS.md

Entry point for agents that do not read `CLAUDE.md` on their own. It holds no
rules: `CLAUDE.md` is the single source of truth (plus `data/CLAUDE.md` and
`shared/CLAUDE.md` in those folders). Read it before any change.

Reviewers, fixers and workflows live once, in `.claude/README.md`,
`.claude/agent-protocol.md`, `.claude/agents/*.md` and `.claude/skills/`
(`pipeline/run.mjs` there decides which reviewers run). Adapt those roles, checklists and verdict formats; do not copy them.

`.ignore` is the one list of paths kept out of default search (generated data,
binary assets, build output); `.aiignore` mirrors it. Query generated JSON with
`rg --no-ignore`. Read docs and code by section with `node .claude/look.mjs`.
