---
check: haiku
fix: haiku
---

## Check

Read first: `docs development docs`, `shared/docs.ts`.

1. Run `pnpm docs:check` and `pnpm vitest run test/server/docs-sync.test.ts test/server/docs-claims.test.ts test/server/shared-docs.test.ts`. Report each failure.
2. For every changed behaviour, command, endpoint, path, limit or rule, find the chapter that owns it (one owner per topic) and confirm the chapter says the new thing. Report stale or missing text.
3. Facts live in code: report any number, version, count, size or list of names typed into prose under `app/` or in the README that a `shared/` module, `package.json` or `countWord()` owns. Report anything edited between `<!-- docs:begin … -->` markers.
4. Commands and paths in prose must be wrapped in `<code>` (backticks in table strings). A new chapter must be in `shared/docs.ts` and wrap its content in `<DocsBook slug="…">`.

## Fix

Read first: `docs development docs`.

Edit the chapter under `app/pages/docs/` that owns the topic, never a second copy. For a fact, read it from its owner (`shared/limits.ts`, `shared/stack.ts`, `shared/audio.ts`, `shared/sources.ts`, `shared/endpoints.ts`, `countWord()`) instead of typing it. Regenerate README regions with `pnpm docs:sync`; never edit between `<!-- docs:begin … -->` markers by hand. Verification command: `pnpm docs:check && pnpm vitest run test/server/docs-sync.test.ts test/server/docs-claims.test.ts`.
