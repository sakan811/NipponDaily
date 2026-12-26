---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs architecture overview conventions`, `shared/server-only.ts`.

1. Run `pnpm type-check`, `pnpm exec eslint .` and `pnpm exec prettier . --check`. Report each failure in the scope.
2. Report any file under `app/` that imports a module listed in `shared/server-only.ts` or anything from `data/words`.
3. Report any change to `data/words/` or `data/reference/` that was not produced by a `pnpm data:*` command (generated data is never hand-edited).
4. Read the diff for real bugs: wrong conditions, unhandled null or error paths, off-by-one, broken imports, leftover debugging code, commented-out code. Report only defects you can explain with a concrete input.
5. Report any use of npm, yarn or npx in scripts, docs or CI instead of pnpm.

## Fix

Fix type, lint and format findings with `pnpm lint` and `pnpm format` only when the findings are lint or format; fix the rest by hand. For a boundary violation, move the logic to a `shared/` module or a server route rather than importing a server-only module into `app/`. For hand-edited generated data, fix the source or the parser and regenerate with the `pnpm data:*` command (`docs authoring commands`); if the source cannot be fixed, put it under NEEDS HUMAN. Verification command: `pnpm type-check && pnpm exec eslint . && pnpm exec prettier . --check`.
