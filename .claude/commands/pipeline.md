---
description: Run the check and fix pipeline over the current change
argument-hint: "[scope: files, a commit range, or empty for git diff main]"
---

Run the review pipeline described in `.claude/README.md` over this scope: $ARGUMENTS
(if empty, `git diff main` plus untracked files).

Run checkers and fixers one at a time (see Pipeline in `.claude/README.md`).

1. Run the checkers whose "Run when" in the roster of `.claude/README.md` matches the scope, giving each the scope. The roster is the only list of triggers; `check-viewport`, `check-visual`, `check-perf` and `check-security` build and run browsers, so run each alone.
2. For each checker that reports FAIL, run its fixer (`fix-<suffix>`) with that checker's findings verbatim, in the order docs, docs-quality, docs-security, bugs, code, dry, feature, theme, ux, viewport, visual, gifs, perf, security, vercel, repo, data, because they edit the same tree.
3. Run the failed checkers again. Allow at most two fix rounds; anything still failing, and every NEEDS HUMAN item, goes to the user.
4. Run `pnpm check-qa`.
5. Report: per checker PASS or FAIL, what the fixers changed, what needs a human decision. Do not commit unless asked.
