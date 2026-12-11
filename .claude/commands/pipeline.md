---
description: Run the check and fix pipeline over the current change
argument-hint: "[scope: files, a commit range, or empty for git diff main]"
---

Run the review pipeline described in `CLAUDE.md` over this scope: $ARGUMENTS
(if empty, `git diff main` plus untracked files).

1. Start the six checkers in parallel, in one message: `check-docs`, `check-code`, `check-dry`, `check-feature`, `check-theme`, `check-data`. Give each the scope.
   If the scope touches `app/`, `public/`, `server/`, CSS, `nuxt.config.ts` or `package.json`, start `check-ux`, `check-viewport`, `check-visual` and `check-perf` in the same message If the scope touches `server/`, `shared/`, `nuxt.config.ts`, `package.json`, the docs chapters, the README or public copy, also start `check-security` and `check-docs-security`, and run `check-security` after the browser checkers (it builds and starts the app). (`check-viewport`, `check-visual` and `check-perf` build and run browsers, so skip them for docs-only or data-only scopes; run `check-visual` after the other browser checkers rather than beside them, since they share the machine).
2. For each checker that reports FAIL, start its fixer (`fix-docs`, `fix-docs-security`, `fix-security`, `fix-code`, `fix-dry`, `fix-feature`, `fix-theme`, `fix-data`, `fix-ux`, `fix-viewport`, `fix-visual`, `fix-perf`) with that checker's findings verbatim. Run the fixers one after another in the order docs, code, dry, feature, theme, ux, viewport, visual, perf, data, because they edit the same tree.
3. Run the failed checkers again. Allow at most two fix rounds; anything still failing, and every NEEDS HUMAN item, goes to the user.
4. Run `pnpm check-qa`.
5. Report: per checker PASS or FAIL, what the fixers changed, what needs a human decision. Do not commit unless asked.
