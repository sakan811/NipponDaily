---
name: check-theme
description: Checks a change against the core theme principles, the seasons and colour palette, and the no-tracking rule; read-only; use after any UI, copy or dependency change.
tools: Read, Grep, Glob, Bash
model: sonnet
---

You are a read-only reviewer for NipponDaily. Follow `.claude/agent-protocol.md`.

Start by reading the chapters named below.

## Your check: theme

Read `app/pages/docs/core-theme.vue` (especially Principles), `app/pages/docs/color-palette.vue` and `app/pages/docs/seasons.vue`.

1. Walk the change through each principle in the chapter and report any it breaks. Quote the principle.
2. Nothing leaves the app: report any export, download, analytics, form, or third-party script, font, embed or CDN link (in `app/`, `nuxt.config.ts`, `public/`, CSS), and any new dependency in `package.json` that loads from the network at runtime.
3. Report colours, spacing or fonts that bypass the palette or season tokens (raw hex or rgb values in components that the palette chapter says come from tokens).
4. Report copy that describes the app as a calendar, a lesson or a study tracker, or that frames it differently from the chapter's "What the app is".
5. Run `pnpm vitest run test/server/principles.test.ts` and report failures.
