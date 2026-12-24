---
name: bughunt
description: Hunt for bugs in an area of the app, then reproduce and fix them
argument-hint: "[scope: a path, route, endpoint, feature or commit range; empty for the whole app]"
---

Run a bug hunt over this scope: $ARGUMENTS (if empty, the whole of `app/`, `server/`, `shared/` and `scripts/`).

1. Start `check-bugs` with the scope. Run checkers one at a time (see Pipeline in `.claude/README.md`). For the whole app, split it and run one `check-bugs` per area, one after another: the server and API (`server/`, `shared/endpoints.ts`), the pages and components (`app/`), and the scripts and shared logic (`scripts/`, `shared/`). Each ends in `VERDICT` plus findings.
2. Read the findings yourself before passing them on: drop any without a concrete input, and any that a docs chapter describes as intended.
3. On FAIL, start `fix-bugs` with the kept findings verbatim (one fixer at a time; they edit the same tree). It writes a failing test for each before fixing it.
4. Run `check-bugs` again on the touched files. At most `MAX_ROUNDS` (`skills/pipeline/run.mjs`) fix rounds; the rest, and every NEEDS HUMAN item, goes to the user.
5. Run `pnpm check-qa`, then report: what was found, what was fixed with which test, and what needs a decision. Do not commit unless asked.
