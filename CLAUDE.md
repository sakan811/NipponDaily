# CLAUDE.md

Agent notes, committed with the repo. The project's knowledge lives in the
in-app docs, a short book of pages under `app/pages/docs/` (chapters listed in
`shared/docs.ts`); do not restate it here. Update the chapters instead.

Read `app/pages/docs/core-theme.vue` and `architecture.vue` before changing what
the app is or how it is built.

Read `app/pages/docs/data-integrity.vue` and `authoring.vue` before touching a
word's form, reading, meaning or origin, or before adding a month, correcting a
word or refreshing sources.

## Rules

- **Branch first.** Always make changes on a new branch, never on `main`. If
  on `main`, create a branch before the first edit.
- **pnpm only.** Prefer the `package.json` scripts (`pnpm check-qa` runs lint,
  format, type-check, build and tests). `pnpm test:run` includes the integration
  test, which builds the app and requests every route, so it does prove the app
  builds; run `pnpm build` on its own only to see its output.
- **See it, play it.** Test visual and feature changes in a real browser, not
  by reading code or unit tests alone (canonical method:
  `app/pages/docs/development.vue#visual-and-reader-testing`). Run `pnpm visual`
  (`--quick` while working, the default run before reporting done, `--full` for
  all seasons including `spring` and `sakura`): it screenshots every page at
  phone, narrow and desktop widths in both colour modes, plays the main flows
  and measures overflow, stacking, contrast, touch size and console errors. Then
  open the contact sheets it lists and look; fix what looks wrong before
  reporting done. Output goes to the scratchpad via `--out`, never the repo.
- **Use it like a real reader.** `pnpm visual` proves nothing is broken, not that
  the app is good to use: it passed clean while the exact word sat far down its
  own search results. For any UX, visual or feature work, also run the real-user
  reader test documented in
  `app/pages/docs/development.vue#visual-and-reader-testing` (summarised below),
  before choosing what to change and again on the finished build.
- **Never hand-edit generated data**: `data/words/`, `data/reference/`. Fix the
  source or the parser and regenerate (see the Adding and fixing words chapter).
- **Nothing under `app/` imports the modules listed in `shared/server-only.ts`
  or `data/words`** (future words would ship to the browser).
- **Keep docs in step.** One owner per topic (see the Development chapter). A
  chapter is `app/pages/docs/<slug>.vue` around `<DocsBook slug="…">`, listed in
  `shared/docs.ts`; figures are `DocDiagram` specs. When a change alters what a
  chapter says, update it in the same change. `test/server/docs-sync.test.ts`
  catches range, endpoint, command, path and chapter-list drift.
- **Facts live in code, docs are generated.** A number, version, count, size or
  list of names in prose is a fact: never type it into `app/` or the README. In
  order: read it from the `shared/` module or `package.json` that owns it
  (`shared/limits.ts`, `shared/stack.ts`, `shared/audio.ts`,
  `shared/sources.ts`, `shared/endpoints.ts`, `countWord()` for a count in
  words); generate it into the README with a `pnpm docs:sync` region (never edit
  between `<!-- docs:begin … -->` markers); only if the owner cannot be imported
  (a pin in `scripts/`, a measured file) type it once and add a case to
  `test/server/docs-claims.test.ts`. Wrap commands and paths in `<code>` (or
  backticks in table strings).
- **One implementation (DRY).** Reuse the existing helper before writing a
  second copy: `ok`/`notFound`/`parseQuery` (`server/utils/`), `useApiData`,
  `AppShell`, `scripts/lib/`. A constant the rules turn on lives in the
  `shared/` module that owns it; `test/server/single-source.test.ts` guards the
  ones already centralized, so add a case there when you centralize another.
- **Nothing leaves the app.** No export, download, analytics, form, or
  third-party script, font or embed (core theme, principle 7).
- AI may pick words, draft headlines and write code. It must never supply a
  reading, meaning, level, layer, morpheme split or etymology.

## Reader test

Full method and checklist live in
`app/pages/docs/development.vue#visual-and-reader-testing`. Quick summary:

Use the built app with a goal, in a real browser, through the UI only: tap,
click, type, Tab and Back. Go straight to an address only for the first page or
a shared link. Run it as agents, one reader each, read-only, then fix, then send
fresh readers to the fixed build.

| Reader       | Screen                         | Goals                                                                       |
| ------------ | ------------------------------ | --------------------------------------------------------------------------- |
| Beginner     | Phone and the narrowest phone  | Understand the front page, read today's word, find "water", kana, ten cards |
| Word nerd    | Laptop, small to wide          | Combine filters, share the link, open a word and come Back, find one kanji  |
| Access       | Keyboard, screen reader, zoom  | Every menu, filter and card; larger text; forced colours; reduced motion    |
| Slow network | Throttled phone (network, CPU) | First paint, layout shift, typing, page changes; compare with `main`        |

- **Ask at each step:** is the thing I came for on the first screen? What made me
  hesitate? Did Back, reload or a shared link lose my place or filters? Does each
  label tell the truth for this word (try words with little data too)?
- **Look at the screenshots**, in both colour modes and more than one season.
  Cover short, long and data-poor words, not only today's.
- **Report** what happened with a measurement (the y of the first result, the
  rank of the exact match, keys to reach it), as P1 blocks or misleads, P2
  friction, P3 polish. Reproduce it twice. Say what worked, so it is kept.
- **After a fix**, measure the same thing again, and add a playtest to
  `scripts/lib/visual-flows.mjs` so it cannot quietly come back.
- **Parallel work:** one git worktree and one port per agent that edits, with
  files split between them; never two builds in one tree. A focus ring in a sweep
  screenshot is the keyboard check, not a defect.
- A fix that would need a reading, meaning or term definition goes to a human.

## Review pipeline

Local subagents in `.claude/agents/` check a change and fix what they find. Each
checker is read-only and ends in `VERDICT: PASS | FAIL` plus findings as
`file:line | problem | rule | fix`. Each fixer takes its checker's findings and
edits only those, then reports `FIXED`, `NEEDS HUMAN` and `VERIFY`.

| Check   | Checker         | Fixer         | Reads                                         |
| ------- | --------------- | ------------- | --------------------------------------------- |
| Docs    | `check-docs`    | `fix-docs`    | Development chapter, `shared/docs.ts`         |
| Code    | `check-code`    | `fix-code`    | Architecture chapter, `shared/server-only.ts` |
| DRY     | `check-dry`     | `fix-dry`     | `test/server/single-source.test.ts`           |
| Feature | `check-feature` | `fix-feature` | Features, Daily words, API, Error states      |
| Theme   | `check-theme`   | `fix-theme`   | Core theme, Color palette, Seasons            |
| Data    | `check-data`    | `fix-data`    | Data integrity, Adding and fixing words       |

Four more pairs run when the scope touches the UI, the server or dependencies:

| Check    | Checker          | Fixer          | Reads                                             |
| -------- | ---------------- | -------------- | ------------------------------------------------- |
| UX/UI    | `check-ux`       | `fix-ux`       | Core theme, Color palette, Error states           |
| Viewport | `check-viewport` | `fix-viewport` | `playwright.config.ts` projects, Core theme       |
| Perf     | `check-perf`     | `fix-perf`     | Architecture chapter, `shared/server-only.ts`     |
| Visual   | `check-visual`   | `fix-visual`   | Core theme, Color palette, Seasons; `pnpm visual` |

Two more pairs run on request, or when the scope touches the docs chapters, the
README or the demo GIFs:

| Check        | Checker              | Fixer              | Reads                                              |
| ------------ | -------------------- | ------------------ | -------------------------------------------------- |
| Docs quality | `check-docs-quality` | `fix-docs-quality` | Development chapter, `shared/docs.ts`              |
| GIFs         | `check-gifs`         | `fix-gifs`         | `scripts/record-showcase.mjs`, Development chapter |

The bug-hunt pair runs on request (`/bughunt [scope]`), before a release, or
when something behaves oddly. Unlike the others it sweeps an area, not only the
diff, and reports a bug only with the input that triggers it; its fixer writes
a failing test for each bug before fixing it.

| Check    | Checker      | Fixer      | Reads                                             |
| -------- | ------------ | ---------- | ------------------------------------------------- |
| Bug hunt | `check-bugs` | `fix-bugs` | Architecture, API, Error states; `server-only.ts` |

Two security pairs run when the scope touches `server/`, `shared/`,
`nuxt.config.ts`, `package.json`, the docs chapters, the README or any public
copy, and before a release. `check-docs-security` keeps every public text free
of secrets, personal or machine details, operational specifics and any mention
of the agents, skills, commands or tools used to build the project (those live
in `CLAUDE.md` and `.claude/` only); `test/server/docs-private.test.ts` guards
it. `check-security` probes the built app on a local port: input, injection,
headers, error leaks, abuse limits, the server-only boundary, secrets and
`pnpm audit --prod`. Run the fixers one at a time, like the others.

| Check         | Checker               | Fixer               | Reads                                             |
| ------------- | --------------------- | ------------------- | ------------------------------------------------- |
| Docs security | `check-docs-security` | `fix-docs-security` | Development chapter, `shared/docs.ts`             |
| Web security  | `check-security`      | `fix-security`      | Architecture, API, Error states; `server-only.ts` |

Two operators do chores rather than review: `ops-merge` (Haiku) merges a green
PR and clears superseded branches, `ops-deps` (Sonnet) batches Dependabot bumps
and repairs the pins they break.

`/visual [flags]` runs the visual pair alone (see it, play it, fix, look again).
Run the pipeline with `/pipeline [scope]` (scope defaults to `git diff main` plus
untracked files):

1. Run the six core checkers in parallel, plus the UX, viewport, visual and perf checkers when the scope touches the UI, server or dependencies.
2. Run the fixer of every FAIL, one at a time (they edit the same tree), with
   the checker's findings verbatim.
3. Re-run the failed checkers. At most two fix rounds; the rest goes to the
   user.
4. Run `pnpm check-qa`.
5. Report PASS or FAIL per check, what changed and what needs a human. Commit
   only when asked.

Fixers never decide product scope or supply a reading, meaning, level, layer,
morpheme split or etymology; those stay under NEEDS HUMAN. The agents run on the
cheapest model that fits (see below): a cheap first pass is not the last word,
so read the findings before accepting a fix.

## Release and housekeeping agents

When asked to ship, merge or tidy, hand the mechanical work to background agents
and keep the main session for decisions. Pick the model by the job: Haiku for
polling and `gh`/`git` chores, Sonnet for work that needs judgment (CI changes,
dependency fallout).

- **Review models** (`model:` in `.claude/agents/`): Haiku for the pattern
  checks, `check-docs`, `check-theme` and `fix-docs`, which compare text to
  text; Sonnet for `check-code`, `check-dry`, `check-feature`, `check-data` and
  the fixers that edit code or data (`fix-code`, `fix-dry`, `fix-feature`,
  `fix-data`, `fix-theme`, the UX, viewport, visual, perf and bug-hunt pairs,
  `ops-deps`), which
  need judgment about types, reuse, behaviour and the AI-never-supplies-data
  rule.
- **Commit** (`/commit`): one-line conventional messages, grouped by topic, no
  footer. Run `pnpm check-qa` first when dependencies or workflows changed; the
  pins it guards (for example the Playwright image tag against the lockfile)
  fail there, not in review.
- **Merge agent** (Haiku): polls the PR's checks in short calls, stops on any
  failure and reports the log tail, rebase-merges with
  `gh pr merge --rebase --delete-branch` (never squash or a merge commit),
  prunes local branches, never force-pushes or commits to `main`.
- **Dependabot cleanup** (same agent, after the merge): a batch PR supersedes
  the individual Dependabot PRs. Check that `main` holds their versions, then
  close each with `Superseded by #<batch>.` and delete its branch. Leave only
  `origin/main`.
- **CI agent** (Sonnet, isolated worktree): measures job and step timings before
  changing anything, never renames or drops the check names the ruleset
  requires, runs `pnpm check-qa`, opens a PR and does not merge it. It waits for
  the batch PR to merge, then rebases onto `main` before pushing.
- Agents report what is unverifiable locally (CI-only behaviour) as `VERIFY`.
