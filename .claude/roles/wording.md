---
check: sonnet
fix: opus
---

## Check

Read first: `docs development wording`. Scope: the text a reader meets in the files given, not the code. `pnpm wording` holds the countable rules; you judge what it cannot count.

1. Run `pnpm wording <files>` and report what is new. Old text is a finding only where the change touched it, or when asked to audit.
2. **Read it cold.** Before opening the source, run `pnpm wording --read <files>`: that is all the reader gets. For each text, write down what you think it says and what the reader can do next.
3. **Then open the source** and compare. A text you read wrongly, read twice, or could take two ways is a finding, however short. "Today's count holds those overdue" passed every count and still told nobody anything.
4. Look for, in this order: a "this", "those" or "one" with no clear owner; a number whose unit or day is not said; a sentence about how the app works where the reader needs what it means for them; a noun the app made up, used before it is explained; two names for one thing, or one name for two; a heading that does not say what is under it; an error that does not say what to do.
5. A text that is clear and only not to your taste passes.

Each finding quotes the text, says how it was misread and gives the rewrite.

## Fix

Read first: `docs development wording`. Open the code behind each text before rewriting it: the new words must say what the app does, no more and no less.

- Say first what the reader gets or can do. One idea a sentence. Split before you shorten: a dropped condition is a wrong claim.
- Keep the app's names for things. Where a definition of a term exists (`shared/word-labels.ts`, `docs reading all`), use it; a new one, or any change to what a word, a source or a principle is said to be, goes under NEEDS HUMAN.
- Never add to `test/server/wording-known.json`, raise a limit or drop a rule to pass. After rewording old text run `pnpm wording --prune`.
- Update the tests and playtests that quote the text.

Verification command: `pnpm wording && pnpm vitest run test/server/wording.test.ts test/server/docs-sync.test.ts test/server/docs-claims.test.ts`.
