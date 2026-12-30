# .claude/

Agent setup for this repo. Not auto-loaded: read it when running reviews or
chores. Project rules are in `/CLAUDE.md`.

| Part                | Holds                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| `agents/`           | the agent types: `check` (read-only), `fix`, and the two operators         |
| `roles/`            | one file per role: a model for each half, a `Check` list and a `Fix` list  |
| `agent-protocol.md` | verdict and fix formats, read-only and git rules                           |
| `look.mjs`          | prints one part of the docs, a file's outline, or a role with its protocol |
| `guard.mjs`         | the hook that refuses what the root rules forbid (`.claude/settings.json`) |
| `shell.mjs`         | reads a command line as the programs it starts, for the guard              |
| `heavy.mjs`         | runs one heavy job under a memory cap and a time limit                     |
| `skills/`           | the workflows below                                                        |

`check-<role>` and `fix-<role>` in these notes mean that agent in that role:
start `check` or `fix`, name the role in the prompt, and pass the model at the
head of its role file. Only the four agent descriptions load with a session; a
role's text loads in the agent that takes it.

The guard reads a command as the shell would (`sudo`, `bash -c`, `$(…)`, a
redirection), but not what a script does once it runs: it stops slips, and the
rules still hold where it is silent. A wrong refusal is fixed in
`test/server/agent-guard.test.ts` first, never by wording the command around it.

Naming rules: root rule 11.

Reading by section: "Look, do not guess" in `/CLAUDE.md`. What these notes name
is checked by `test/server/agent-config.test.ts`.

## Pipeline

Checkers and fixers run one at a time by default, never in parallel: they
share one machine and one tree, and heavy jobs follow Memory in `CLAUDE.md`.

Workflows are skills in `skills/`, each a loop that ends in a verdict:

| Skill       | Takes                 | Ends when                                                       |
| ----------- | --------------------- | --------------------------------------------------------------- |
| `/task`     | any request           | its own checks hold and the pipeline is done                    |
| `/pipeline` | the current change    | every due checker and `pnpm check-qa` pass, or a person decides |
| `/audit`    | the repo, or aspects  | the findings are ranked for a person to choose from             |
| `/bughunt`  | an area               | each bug found has a failing test and a fix                     |
| `/visual`   | the current change    | the screens were looked at and pass                             |
| `/land`     | a change that is done | it is in a pull request, or with `merge`, live                  |

`skills/pipeline/run.mjs` decides which agents run, in what order and how many
fix rounds each gets; a pass holds until a file in that checker's scope changes.

Fixers never decide product scope or supply a reading, meaning, level, layer,
morpheme split or etymology (NEEDS HUMAN). A cheap first pass is not the last
word: read the findings before accepting a fix.

## Hierarchy

Work from the repo down. Each level owns a folder, its rules (the folder's
`CLAUDE.md` when it has one, loaded only when you work there) and its agents.
A change is reviewed at the level it touches; the levels above only when it
crosses them.

| Level          | Owns                                                      | Rules                        |
| -------------- | --------------------------------------------------------- | ---------------------------- |
| repo           | root files, `.github/`, `.claude/`, dependencies, secrets | `CLAUDE.md`                  |
| shared, server | facts, API, server-only boundary                          | `shared/CLAUDE.md`           |
| app            | pages, components, styles                                 | `CLAUDE.md` (theme, seasons) |
| docs           | chapters, README, demo GIFs                               | `CLAUDE.md` rules 4, 11      |
| data           | generated words and references, sources                   | `data/CLAUDE.md`             |

Agents per level: roster below (Level column).

## Roster

A role's model is at the head of its role file (an operator's in its agent file), and what calls for a checker only in `STAGES` (`skills/pipeline/run.mjs`).

| Role                               | Level                     | Scope                                                                                               |
| ---------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------- |
| `docs`                             | docs                      | docs, README and code agree                                                                         |
| `theme`                            | app                       | core theme, palette, seasons                                                                        |
| `code`                             | shared, server            | types, lint, boundary, bugs                                                                         |
| `dry`                              | shared, server            | duplicated logic                                                                                    |
| `feature`                          | app                       | feature delivered, tests                                                                            |
| `data`                             | data                      | no AI-supplied or hand-edited data                                                                  |
| `ux`, `viewport`, `visual`, `perf` | app                       | UI, layouts, screenshots, bundle                                                                    |
| `security`                         | shared, server            | probes the built app, `pnpm audit --prod`                                                           |
| `docs-security`                    | docs                      | public text free of private details and tooling mentions                                            |
| `docs-quality`                     | docs                      | one owner per topic, gaps, cross-links                                                              |
| `wording`                          | app, shared, server, docs | whether a reader understands the text: read cold, then against the code                             |
| `gifs`                             | docs                      | README demo GIFs vs app and recorder                                                                |
| `vercel`                           | repo                      | free-plan usage on Vercel: compute, caching, bandwidth, build, deployment size                      |
| `bugs`                             | shared, server            | bug hunt                                                                                            |
| `repo`                             | repo                      | repo level: agent setup cost, routing and security, CI, dependencies, secrets                       |
| `ops-merge`                        | repo                      | operator: rebase-merges a green PR (see `CLAUDE.md`), clears superseded branches and Dependabot PRs |
| `ops-deps`                         | repo                      | operator: batches Dependabot bumps, repairs the pins they break                                     |

## Housekeeping

- Ship, merge and tidy chores go to background agents; the main session keeps
  the decisions.
- Match the model to the task: Haiku for text comparison and `gh`/`git`
  chores; Sonnet for routine checks and fixes in code, data, docs and layout;
  Opus for design work, visual and UX judgment, bug hunting and security review.
- Commit: one-line conventional messages grouped by topic, no footer unless
  told otherwise. Run `pnpm check-qa` first when dependencies or workflows changed.
- Merging and clearing superseded PRs: `ops-merge`.
- CI work: measure job and step timings before changing anything, and never
  rename or drop a required check name.
- Parallel editing agents: one git worktree and one port each, files split
  between them. A focus ring in a sweep screenshot is the keyboard check, not a defect.
- Report what cannot be verified locally (CI-only behaviour) as `VERIFY`.
