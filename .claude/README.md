# .claude/

Agent setup for this repo. Not auto-loaded: read it when running reviews or
chores. Project rules are in `/CLAUDE.md`; every checker and fixer follows
`agent-protocol.md` (verdict and fix formats, read-only and git rules).

Naming rules: root rule 11.

## Pipeline

Checkers and fixers run one at a time by default, never in parallel: they
share one machine and one tree, and heavy jobs follow Memory in `CLAUDE.md`.

`/pipeline [scope]` runs the checkers, the fixers of every FAIL and
`pnpm check-qa`; its steps live in `commands/pipeline.md`.

Fixers never decide product scope or supply a reading, meaning, level, layer,
morpheme split or etymology (NEEDS HUMAN). A cheap first pass is not the last
word: read the findings before accepting a fix.

`/visual [flags]` runs `check-visual` and `fix-visual` alone. `/bughunt [scope]`
runs `check-bugs` over an area (not only the diff; a bug needs a triggering
input) and `fix-bugs` writes a failing test before each fix.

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

Every checker has a fixer of the same suffix; the two operators have none. Models live only in each agent's frontmatter.

| Suffix                             | Level          | Scope                                                                                               | Run when                                                                                                           |
| ---------------------------------- | -------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `docs`                             | docs           | docs, README and code agree                                                                         | always                                                                                                             |
| `theme`                            | app            | core theme, palette, seasons                                                                        | always                                                                                                             |
| `code`                             | shared, server | types, lint, boundary, bugs                                                                         | always                                                                                                             |
| `dry`                              | shared, server | duplicated logic                                                                                    | always                                                                                                             |
| `feature`                          | app            | feature delivered, tests                                                                            | always                                                                                                             |
| `data`                             | data           | no AI-supplied or hand-edited data                                                                  | always                                                                                                             |
| `ux`, `viewport`, `visual`, `perf` | app            | UI, layouts, screenshots, bundle                                                                    | scope touches `app/`, `public/`, `server/`, CSS, `nuxt.config.ts`, `package.json`; skip for docs-only or data-only |
| `security`                         | shared, server | probes the built app, `pnpm audit --prod`                                                           | scope touches `server/`, `shared/`, `nuxt.config.ts`, `package.json`; before a release                             |
| `docs-security`                    | docs           | public text free of private details and tooling mentions                                            | scope touches docs, README or copy; before a release                                                               |
| `docs-quality`                     | docs           | clarity, gaps, cross-links                                                                          | on request; alongside `docs-security` on a docs or README change                                                   |
| `gifs`                             | docs           | README demo GIFs vs app and recorder                                                                | on request, or UI changes                                                                                          |
| `vercel`                           | repo           | free-plan usage on Vercel: compute, caching, bandwidth, build, deployment size                      | scope touches `server/`, `nuxt.config.ts`, `vercel.json`, `public/`; before a release; on request                  |
| `bugs`                             | data           | bug hunt                                                                                            | on request, before a release                                                                                       |
| `repo`                             | repo           | repo level: agent setup cost, routing and security, CI, dependencies, secrets                       | scope touches the repo root, `.github/`, `.claude/`, `CLAUDE.md` or `package.json`; before a release               |
| `ops-merge`                        | repo           | operator: rebase-merges a green PR (see `CLAUDE.md`), clears superseded branches and Dependabot PRs | on request, to ship                                                                                                |
| `ops-deps`                         | repo           | operator: batches Dependabot bumps, repairs the pins they break                                     | on request, for dependency bumps                                                                                   |

## Housekeeping

- Ship, merge and tidy chores go to background agents; the main session keeps
  the decisions.
- Match the model to the task: Haiku for text comparison and `gh`/`git`
  chores; Sonnet for routine checks and fixes in code, data, docs and layout;
  Opus for design work, visual and UX judgment, bug hunting and security review.
- Commit: one-line conventional messages grouped by topic, no footer unless
  told otherwise. Run `pnpm check-qa` first when dependencies or workflows changed.
- Merge agent: poll checks in short calls, stop on any failure, never
  force-push or commit to `main`, prune local branches. After a batch PR, close
  each superseded Dependabot PR with `Superseded by #<batch>.` and delete its branch.
- CI agent (Sonnet, isolated worktree): measure job and step timings before
  changing anything, never rename or drop required check names, run
  `pnpm check-qa`, open a PR and do not merge it; rebase onto `main` first.
- Parallel editing agents: one git worktree and one port each, files split
  between them. A focus ring in a sweep screenshot is the keyboard check, not a defect.
- Report what cannot be verified locally (CI-only behaviour) as `VERIFY`.
