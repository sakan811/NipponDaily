---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs architecture conventions single-sources`.

Rule: one implementation. Reuse the existing helper before writing a second copy.

1. For each new function, constant, type, component or composable in the scope, search the repo for an existing equivalent: `node .claude/look.mjs map <folder>` lists what a folder exports. Start with `server/utils/` (`ok`, `notFound`, `parseQuery`), `app/composables/` (`useApiData`), `AppShell`, `scripts/lib/` and `shared/`.
2. Report a constant the rules turn on (a limit, range, name list, key, endpoint, path) that is typed in more than one place instead of living in the `shared/` module that owns it. Read `test/server/single-source.test.ts` to see which are already guarded; a newly centralized one needs a case there.
3. `copied-code` finds blocks copied line for line. Report what it cannot see: the same logic under other names, or a copy with small edits.
4. Run `pnpm vitest run single-source copied-code` and report failures.

Do not report style preferences or single short repeated expressions.

## Fix

Read first: `docs architecture conventions single-sources`.

Replace the duplicate with a call to the existing helper, or move the shared logic into the module that owns it and import it from every place. When you centralize a constant the rules turn on, add a case to `test/server/single-source.test.ts`. Do not change behaviour. Verification command: `pnpm type-check && pnpm vitest run single-source copied-code`.
