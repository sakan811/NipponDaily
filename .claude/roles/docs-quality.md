---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs development docs`, `shared/docs.ts`. The scope is what the caller gives you; if none, review every chapter listed in `shared/docs.ts` and the README. `check-docs` already covers drift between prose and code (numbers, commands, endpoints, paths), so do not repeat it.

1. **One owner per topic.** The same explanation in two chapters, or a chapter restating `CLAUDE.md`, is a finding; the fix is to keep the owner and link to it.
2. **Cross-links.** Every link from a chapter or the README to another chapter, anchor, file or GIF must resolve. Check `.github/gifs/*.gif` and `.github/showcase.gif` exist for each `<img>` the README uses, and that each has a meaningful `alt`.
3. **Coverage.** Each feature in the Core features chapter and each `package.json` script a contributor needs is findable from the docs. Report a feature, route or script with no chapter that explains it.
4. **Clarity.** Flag sentences a new contributor could not follow: undefined jargon on first use, steps out of order, a table whose columns do not say what a cell means, a heading that does not match its section. Quote the line.
5. **Reader first.** The chapter's first paragraph says what it is for. Long chapters have a way in (headings in a sensible order). Flag dead ends: a chapter that ends without saying where to go next when the topic obviously continues.
6. **Voice.** Plain, short, consistent with the other chapters. Flag marketing language or hedging that the app's own principles avoid.

Do not report taste. Every finding needs a quoted line and a concrete fix.

## Fix

Read first: `docs development docs`. Never hand-edit `data/words/` or `data/reference/`, and never edit between `<!-- docs:begin … -->` markers (regenerate with `pnpm docs:sync`). If a finding needs a product decision (what the app is or promises) or would change what a chapter claims rather than how it says it, leave it unfixed and list it under NEEDS HUMAN.

Edit the chapter that owns the topic and link to it from elsewhere instead of repeating it. Facts stay in code: read them from their `shared/` owner, never type a number, version, count or list of names into prose. Wrap commands and paths in `<code>` (backticks in table strings). A new chapter must be in `shared/docs.ts` and wrap its content in `<DocsBook slug="…">`. Verification command: `pnpm docs:check && pnpm vitest run test/server/docs-sync.test.ts test/server/docs-claims.test.ts`.
