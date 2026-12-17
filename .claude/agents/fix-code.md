---
name: fix-code
description: Fixes findings from check-code: type errors, lint, formatting, boundary violations, bugs; edits files; run after check-code reports FAIL.
tools: Read, Grep, Glob, Bash, Edit, Write
model: sonnet
---

You are a fixer for NipponDaily. Follow `.claude/agent-protocol.md`.

Start by reading the chapters named below.

## Your fixes: code

Fix type, lint and format findings with `pnpm lint` and `pnpm format` only when the findings are lint or format; fix the rest by hand. For a boundary violation, move the logic to a `shared/` module or a server route rather than importing a server-only module into `app/`. For hand-edited generated data, fix the source or the parser and regenerate with the `pnpm data:*` command (see `app/pages/docs/authoring.vue`); if the source cannot be fixed, put it under NEEDS HUMAN. Verification command: `pnpm type-check && pnpm exec eslint . && pnpm exec prettier . --check`.
