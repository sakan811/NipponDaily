---
name: land
description: Takes a verified change to a pull request, through CI, and with "merge" to main and production.
argument-hint: "[merge]"
disable-model-invocation: true
---

Land the current branch. Calling this is the go-ahead to commit, push and open
a pull request; only the word `merge` in "$ARGUMENTS" is the go-ahead to merge.

1. **Gate.** `node .claude/skills/pipeline/run.mjs start`, with no flags, must
   print `DONE`: passes for this content are kept, and an `--only` or
   `--check-only` run does not count. A release needs `--release` too.
   Otherwise run the `pipeline` skill to its end first. On `HUMAN`, stop and ask.
2. **Commit and push** by topic (Housekeeping in `.claude/README.md`), from a
   branch, never `main`, then open the pull request: what changed for a reader, and how it was verified.
3. **CI.** Wait for every check on the head commit. On a red one, read its log,
   reproduce it here, fix the cause, run the pipeline again and push. Never
   rerun a job in the hope that it passes, or weaken a test. After two
   failed attempts at one cause, stop and report.
4. **Merge**, only when asked for: `ops-merge` with the pull request number.
5. **Database.** A merge does not run the new files in `supabase/migrations/`,
   and the app says that the database is behind until someone does. Name them in
   the report, oldest first. Run them only when asked to: read which ones the
   project has, apply the missing ones unchanged, then confirm by a read-only
   query that the rows are all there and that `anon` may run no function.
6. **Production.** After a merge, confirm on the live site that the change is
   there and that today's word loads. If it is not, say so and propose the revert.
7. What CI or production caught that the pipeline did not is a gap: close it as
   in step 4 of the `task` skill.
