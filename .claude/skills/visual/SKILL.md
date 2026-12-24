---
name: visual
description: See and play the app, then fix what looks or behaves wrong
argument-hint: "[--quick | --full | --only <text>]"
---

Run the visual check over the current change, flags: $ARGUMENTS

1. Start `check-visual` with the scope (`git diff main` plus untracked files) and these flags. It runs `pnpm visual`, reads the report and the contact sheets, and ends in `VERDICT` plus findings.
2. On FAIL, start `fix-visual` with the findings verbatim, then run `check-visual` again. At most `MAX_ROUNDS` (`skills/pipeline/run.mjs`) fix rounds; the rest, and every NEEDS HUMAN item, goes to the user.
3. Report the verdict, what changed, the paths of the contact sheets so the user can look, and what needs a decision. Do not commit unless asked.
