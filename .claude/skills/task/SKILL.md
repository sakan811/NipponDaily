---
name: task
description: Takes a piece of work on this repo from request to verified change, choosing the agents by the kind of task and looping until they pass. Use for any request that changes the app, its data, docs, tests or tooling.
argument-hint: "<what to do>"
---

Deliver this task: $ARGUMENTS

The loop is brief, build, verify, learn. Each turn of it ends in a fact (a
test, a verdict, a gate), never in an opinion that the work looks done.

## 1. Brief

Name the kind of task, read the docs sections `CLAUDE.md` lists for it, and write
down what will be true when it is done, as checks someone could run. Ask only
for a decision the repo cannot answer. On `main`, branch first.

| Kind               | Before building                                                   | Start the pipeline with  |
| ------------------ | ----------------------------------------------------------------- | ------------------------ |
| feature            | the Core features chapter; a test that fails for want of it       | (nothing extra)          |
| bug                | `check-bugs` on the area; a failing test for each bug             | `--with bugs`            |
| look, layout, copy | the reader test in the Development chapter; screenshots before    | (nothing extra)          |
| words, sources     | `data/CLAUDE.md`; the source or parser is fixed, never the output | `--with data`            |
| wording            | `pnpm wording <file>`, and the text read cold (`--read`)          | `--with wording`         |
| docs               | the owner chapter of the topic                                    | `--with docs-quality`    |
| speed, cost        | `check-perf` or `check-vercel` first, for the numbers to beat     | `--with perf,vercel`     |
| security           | `check-security` on the area; a test that shows the weakness      | `--with security`        |
| dependencies       | `ops-deps` does the bumps                                         | `--with security,perf`   |
| CI, agent setup    | `.claude/README.md`; job timings before changing CI               | `--with repo`            |
| release            | nothing: judge everything since the last tag                      | `--base <tag> --release` |

A finding list is not a task: `/audit` makes one. Split a task of several
kinds into slices that each work alone, and take each through the loop.

## 2. Build

Write the change yourself, smallest slice first, with its test, its owner
chapter and, for a visual problem, its playtest. After each slice run
`pnpm test:guards` and the tests of the files you touched (`pnpm vitest run <file>`).

## 3. Verify

Run the `pipeline` skill with the flags above. It picks the other agents from
the files that changed, and loops check, fix, check until it says `DONE` or
`HUMAN`. If it shows the brief was wrong, go back to 1.

## 4. Learn

For each defect an agent or a person found, ask what would have caught it
sooner, and add the cheapest of: a test, a playtest, a line in that checker's
file. A checker that was wrong twice gets its file corrected the same way.

## 5. Report

Against the checks in the brief: what holds and how it was verified, what the
agents changed, and what waits for a person. Commit only if asked; `/land`
takes it to production.
