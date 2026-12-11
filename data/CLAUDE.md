# data/

- `words/` and `reference/` are generated, never hand-edited (root rule 3) and never formatted (`.prettierignore`); large, so query one entry with `rg` rather than reading whole files. Regenerate with the matching `pnpm data:*` script (see `app/pages/docs/authoring.vue`).
- `word-plan/` is the hand-kept plan per month; `drafts/` is ignored scratch.
- Readings, meanings, levels, layers, morpheme splits and etymology come from the cited sources only, never from AI. Read `app/pages/docs/data-integrity.vue` first.
