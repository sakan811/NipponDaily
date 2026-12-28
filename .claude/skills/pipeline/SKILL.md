---
name: pipeline
description: Runs the check and fix agents over the current change in stages, like CI, looping until every check passes or needs a person. Use after a change is built, or to resume a run.
argument-hint: "[--base REF] [--with a,b] [--only a,b] [--release] [--all] [--check-only]"
---

`run.mjs` beside this file holds the state of the run and decides each step:
which agents the changed files call for, in what order, what is due again
after an edit, and when to stop. Do what it says; do not choose agents by hand.

If a run of this change is under way (`run.mjs status`), go on with
`run.mjs next`. Otherwise, or for new flags, start one; failures carry over:

```bash
node .claude/skills/pipeline/run.mjs start $ARGUMENTS
```

Before the first agent, run `pnpm test:guards` and fix what it reports (with
`--check-only`, list it with the findings): no agent is spent on what a test can say.

Then repeat. One agent at a time: they share one tree and one machine.

- **`run check-<suffix>`**: start the `AGENT` it prints (type, model, role) with
  the role and the printed scope as the prompt. Read its
  findings against the code before you believe them; drop one with no evidence,
  or one a chapter describes as intended, and say so in the report. Record what is left:
  `run.mjs record check-<suffix> pass`, or `fail` with the findings on stdin.
  When the same checker is due again in this session, resume that agent with what
  changed since: it has read the code already.
- **`run fix-<suffix>`**: the same, with the printed findings verbatim.
  Read its diff, keep its NEEDS HUMAN list for the report, then
  `run.mjs record fix-<suffix> done`.
- **`run pnpm check-qa`**: `run.mjs record gate pass`, or `fail`.
- **`repair`**: fix the first cause in the gate's output, run `pnpm check-qa` again and
  record the gate, even when no file changed: the count of failures ends the loop.
- **`TRIAGE`** (`--check-only`), **`HUMAN`**, **`DONE`**: stop and report.
  A finding the person decides to accept is recorded as a pass, and reported.

Never record a result you did not see. An agent that died or did not end in
its verdict format is run again, not recorded. `status` lists where each stands.

Report per checker its last verdict and rounds, what the fixers changed, the
findings you dropped and why, and what needs a person. Do not commit unless asked.
