# .claude/

Agent setup for this repo. Not auto-loaded: read it when running reviews or
chores. Project rules are in `/CLAUDE.md`; every checker and fixer follows
`agent-protocol.md` (verdict and fix formats, read-only and git rules).

Naming rules: root rule 10.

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

| Level          | Owns                                                      | Rules                        | Agents                                                                       |
| -------------- | --------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------- |
| repo           | root files, `.github/`, `.claude/`, dependencies, secrets | `CLAUDE.md`                  | `check-repo`, `ops-merge`, `ops-deps`                                        |
| shared, server | facts, API, server-only boundary                          | `shared/CLAUDE.md`           | `check-code`, `check-dry`, `check-security`, `check-perf`                    |
| app            | pages, components, styles                                 | `CLAUDE.md` (theme, seasons) | `check-ux`, `check-viewport`, `check-visual`, `check-theme`, `check-feature` |
| docs           | chapters, README, demo GIFs                               | `CLAUDE.md` rules 5, 10      | `check-docs`, `check-docs-security`, `check-docs-quality`, `check-gifs`      |
| data           | generated words and references, sources                   | `data/CLAUDE.md`             | `check-data`, `check-bugs`                                                   |

Every `check-*` has a `fix-*` of the same suffix.

## Roster

Every checker has a fixer of the same suffix; the two operators have none. Models are in each agent frontmatter.

| Suffix                             | Scope                                                                                               | Model (check / fix) | Run when                                                                                                           |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `docs`                             | docs, README and code agree                                                                         | haiku / haiku       | always                                                                                                             |
| `theme`                            | core theme, palette, seasons                                                                        | haiku / sonnet      | always                                                                                                             |
| `code`                             | types, lint, boundary, bugs                                                                         | sonnet / sonnet     | always                                                                                                             |
| `dry`                              | duplicated logic                                                                                    | sonnet / sonnet     | always                                                                                                             |
| `feature`                          | feature delivered, tests                                                                            | sonnet / sonnet     | always                                                                                                             |
| `data`                             | no AI-supplied or hand-edited data                                                                  | sonnet / sonnet     | always                                                                                                             |
| `ux`, `viewport`, `visual`, `perf` | UI, layouts, screenshots, bundle                                                                    | by file             | scope touches `app/`, `public/`, `server/`, CSS, `nuxt.config.ts`, `package.json`; skip for docs-only or data-only |
| `security`                         | probes the built app, `pnpm audit --prod`                                                           | by file             | scope touches `server/`, `shared/`, `nuxt.config.ts`, `package.json`; before a release                             |
| `docs-security`                    | public text free of private details and tooling mentions                                            | by file             | scope touches docs, README or copy; before a release                                                               |
| `docs-quality`                     | clarity, gaps, cross-links                                                                          | by file             | on request; alongside `docs-security` on a docs or README change                                                   |
| `gifs`                             | README demo GIFs vs app and recorder                                                                | by file             | on request, or UI changes                                                                                          |
| `bugs`                             | bug hunt                                                                                            | by file             | on request, before a release                                                                                       |
| `repo`                             | repo level: agent setup cost, routing and security, CI, dependencies, secrets                       | sonnet / sonnet     | scope touches the repo root, `.github/`, `.claude/`, `CLAUDE.md` or `package.json`; before a release               |
| `ops-merge`                        | operator: rebase-merges a green PR (see `CLAUDE.md`), clears superseded branches and Dependabot PRs | haiku               | on request, to ship                                                                                                |
| `ops-deps`                         | operator: batches Dependabot bumps, repairs the pins they break                                     | sonnet              | on request, for dependency bumps                                                                                   |

## Housekeeping

- Ship, merge and tidy chores go to background agents; the main session keeps
  the decisions.
- Pick the cheapest model that fits: Haiku for text comparison and `gh`/`git`
  chores, Sonnet for code, data and judgment.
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
