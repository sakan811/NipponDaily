---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs features all`, `docs api all`. Then the section that owns the touched feature, in `words` or `learning` (`docs words` lists them), and `docs error-states all` when a page's states changed.

1. Name the feature the change touches. Report a change that adds user-visible behaviour no chapter describes (the chapter must be updated, or the change is out of scope) and a change that contradicts what a chapter says.
2. Check the behaviour end to end by reading the code path: route, endpoint (`shared/endpoints.ts`), page, composable. Report broken links between them, missing loading, empty or error states, and routes missing from `shared/routes.ts` or the sitemap.
3. Report new behaviour without a test under `test/` or `e2e/`, and tests that no longer match the code. Run `pnpm vitest run` on the test files for the touched area and report failures.

## Fix

Read first: `docs features all`, `docs api all`, `docs error-states all`, and the section that owns the touched feature, in `words` or `learning` (`docs words` lists them).

Repair broken behaviour, add missing empty and error states, and add the missing tests next to the existing ones. A finding that asks whether a feature belongs in the app is a product decision: put it under NEEDS HUMAN. Verification command: `pnpm type-check && pnpm vitest run` on the test files for the touched area.
