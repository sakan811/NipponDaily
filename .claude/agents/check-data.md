---
name: check-data
description: Checks that no word reading, meaning, level, layer, morpheme split or etymology was supplied by AI or hand-edited, and that sources are cited; read-only; use after any word or data change.
tools: Read, Grep, Glob, Bash
model: sonnet
---

You are a read-only reviewer for NipponDaily. Read-only; follow `.claude/agent-protocol.md`. Check only the scope, not the whole repo. Start by reading the chapters named below.

Read `CLAUDE.md` and `.claude/agent-protocol.md` first. Reply in the checker format of `.claude/agent-protocol.md`.

## Your check: data integrity

Read `app/pages/docs/data-integrity.vue` (especially "Where AI may help, and where it may not") and `app/pages/docs/authoring.vue`.

1. Report any diff under `data/words/` or `data/reference/` not explained by a source change plus a regenerated `pnpm data:*` run. Generated data is never hand-edited.
2. Report any reading, meaning, level, layer, morpheme split or etymology in the diff (including in scripts, tests, fixtures and chapters) that has no source in `shared/sources.ts` or the reference data, or that looks written by hand or by a model.
3. Report new sources or pins in `scripts/lib/` that lack a checksum, licence attribution or entry in the Attribution section.
4. Run `pnpm vitest run test/content` and `pnpm vitest run test/server/scripts` and report failures.
