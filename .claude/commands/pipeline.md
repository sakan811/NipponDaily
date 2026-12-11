---
description: Run the check and fix pipeline over the current change
argument-hint: "[scope: files, a commit range, or empty for git diff main]"
---

Run the review pipeline described in `.claude/README.md` over this scope: $ARGUMENTS
(if empty, `git diff main` plus untracked files).

Run checkers and fixers one at a time (see Pipeline in `.claude/README.md`).

1. Run the checkers, giving each the scope:
   - always: `check-docs`, `check-code`, `check-dry`, `check-feature`, `check-theme`, `check-data`.
   - scope touches `app/`, `public/`, `server/`, CSS, `nuxt.config.ts` or `package.json`: also `check-ux`, `check-viewport`, `check-visual`, `check-perf`.
   - scope touches `server/`, `shared/`, `nuxt.config.ts`, `package.json`, the docs chapters, the README or public copy: also `check-security` and `check-docs-security`.
   - scope touches the repo root, `.github/`, `.claude/`, `CLAUDE.md` or `package.json`: also `check-repo`.
   - skip `check-viewport`, `check-visual` and `check-perf` for docs-only or data-only scopes.
   - `check-viewport`, `check-visual`, `check-perf` and `check-security` build and run browsers: run each alone, one after another.
2. For each checker that reports FAIL, run its fixer (`fix-<suffix>`) with that checker's findings verbatim, in the order docs, docs-security, code, dry, feature, theme, ux, viewport, visual, perf, security, repo, data, because they edit the same tree.
3. Run the failed checkers again. Allow at most two fix rounds; anything still failing, and every NEEDS HUMAN item, goes to the user.
4. Run `pnpm check-qa`.
5. Report: per checker PASS or FAIL, what the fixers changed, what needs a human decision. Do not commit unless asked.
