---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs data-integrity ai provenance what-the-checks-prove data-attribution`, `docs authoring commands refreshing-the-sources`.

1. Report any diff under `data/words/` or `data/reference/` not explained by a source change plus a regenerated `pnpm data:*` run. Generated data is never hand-edited.
2. Report any reading, meaning, level, layer, morpheme split or etymology in the diff (including in scripts, tests, fixtures and chapters) that has no source in `shared/sources.ts` or the reference data, or that looks written by hand or by a model.
3. Report new sources or pins in `scripts/lib/` that lack a checksum, licence attribution or entry in the Attribution section.
4. Run `pnpm vitest run test/content` and `pnpm vitest run test/server/scripts` and report failures.

## Fix

Read first: `docs data-integrity ai provenance data-attribution`, `docs authoring commands correcting-a-word-s-form-reading-or-meaning refreshing-the-sources`.

Fix the source or the parser under `scripts/`, then regenerate with the matching `pnpm data:*` command. You may never supply a reading, meaning, level, layer, morpheme split or etymology yourself: if a finding needs one, put it under NEEDS HUMAN. Add a missing attribution to the chapter that owns it. Verification command: `pnpm vitest run test/content test/server/scripts`.
