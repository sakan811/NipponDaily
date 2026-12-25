# data/

- `words/` and `reference/` are generated, never hand-edited (root rule 7) and never formatted (`.prettierignore`); large, so query one entry with `rg` rather than reading whole files. Regenerate with the matching `pnpm data:*` script (`docs authoring commands`).
- `word-plan/` is the hand-kept plan per month.
- Readings, meanings, levels, layers, morpheme splits and etymology come from the cited sources only, never from AI. First: `node .claude/look.mjs docs data-integrity ai`.
