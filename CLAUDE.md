# CLAUDE.md

Agent entry point. Knowledge lives in the in-app docs
(`app/pages/docs/<slug>.vue`, listed in `shared/docs.ts`); do not restate it
here or in code comments. The product principles (features, visual, device
compatibility, data, accuracy, citation, privacy) are written once, in
Principles in `core-theme.vue`. Agents: `.claude/README.md`.

## Rules

### Repo

1. **Branch first.** Never change `main`. On `main`, create a branch before the first edit.
2. **pnpm only.** Never npm, yarn or npx (`pnpm exec` is fine).
   Commit or push only when asked. Rebase merge only. Commit style: Housekeeping in `.claude/README.md`.

### Source code

3. **Server-only boundary.** Nothing under `app/` imports a module listed in `shared/server-only.ts` or `data/words`.
4. **Facts live in code.** Never type a number, version, count, size or list of names into `app/` or the README. Read it from its owner (`shared/limits.ts`, `stack.ts`, `audio.ts`, `sources.ts`, `endpoints.ts`, `package.json`, `countWord()` in `shared/count.ts`); else generate it into the README with `pnpm docs:sync` (never edit between `<!-- docs:begin … -->` markers); else type it once and add a case to `test/server/docs-claims.test.ts`. Wrap commands and paths in `<code>` (backticks in table strings).
5. **One implementation (DRY).** Reuse before writing a second copy: `ok`/`notFound`/`parseQuery` (`server/utils/`), `useApiData`, `AppShell`, `scripts/lib/`. A constant the rules turn on lives in its `shared/` module; add a case to `test/server/single-source.test.ts` when you centralize one.
6. **Keep docs in step.** One owner chapter per topic; update it in the same change (`test/server/docs-sync.test.ts` catches drift). A chapter is `app/pages/docs/<slug>.vue` around `<DocsBook slug="…">`, listed in `shared/docs.ts`.

### Data, accuracy, citation, privacy

7. **Never hand-edit generated data** (`data/words/`, `data/reference/`). Fix the source or parser and regenerate.
8. **AI never supplies** a reading, meaning, level, layer, morpheme split or etymology. It may pick words, draft headlines and write code. Hand such a fix to a human.
9. **Cite what you show.** A page that shows a source's data shows its credit line from `shared/sources.ts`, never retyped; add it in the same change.
10. **Nothing leaves the app.** No export, download, analytics, form or third-party script, font, embed (not `/review`).

### Visual and device compatibility

Run `pnpm visual`, open the contact sheets it lists, and
fix what looks wrong. Also run the real-user reader test (method, reader
profiles, P1-P3 reporting) in `app/pages/docs/development.vue#visual-and-reader-testing`,
before choosing a change and again on the finished build. Add a playtest to
`scripts/lib/visual-flows.mjs` for each fixed problem.

### Agentic development

11. **Public text never mentions the AI tooling** (agents, skills, commands, `.claude`). README, in-app docs and app copy stay clean (`test/server/docs-private.test.ts`); only `CLAUDE.md` and `.claude/` may name them.

Memory: size every heavy job to the machine you are on.

- Heavy jobs: build, `pnpm visual`, browser, full test run, sub-agent. Run one at a time. Never run two builds in one tree.
- Before one, read `free -m` (the `available` column) and `nproc`. If little is free, stop other jobs first.
- Cap it so the job dies instead of the machine: `systemd-run --user --scope -q -p MemoryMax=<cap> -p MemorySwapMax=<cap/4> timeout 600 <cmd>`. Set `<cap>` to about 40% of available memory, never above it. If the job dies at the cap, do not raise it blindly; leave that check to CI.
- Without `systemd-run`, use `ulimit -v` or a container limit, or skip the local run.
- Prefer a targeted `pnpm vitest run <file>` over `pnpm test:run`.

## Commands

- `pnpm check-qa`: lint, format, type-check, build, tests (rewrites files through lint and format): run before reporting done
- `pnpm test:run`: all tests; builds the app and requests every route
- `pnpm lint`, `pnpm format`, `pnpm type-check`: single gates (`lint` and `format` write; checkers use `pnpm exec eslint .` and `pnpm exec prettier . --check`)
- `pnpm visual`: browser sweep; `--quick` while working, default before done, `--full` for all seasons; output via `--out` to the scratchpad, never the repo
- `pnpm docs:sync` / `docs:check`: regenerate / verify README regions
- `pnpm data:*`: regenerate data; see Adding and fixing words

## Where to read what

- change what the app is, copy, or a principle (any group): `core-theme.vue`, `architecture.vue`
- touch a word's form, reading, meaning or origin; add a month; correct a word; refresh sources: `data-integrity.vue`, `authoring.vue`
- change UI, colour or seasons: `core-theme.vue`, `color-palette.vue`, `seasons.vue`, `error-states.vue`
- change a feature, daily words or an endpoint: `features.vue`, `words.vue`, `api.vue`
- change commands, tests, docs or release: `development.vue`
- agent setup: `.claude/README.md`
- any other topic: `shared/docs.ts` lists every chapter

Read `data/CLAUDE.md` before touching `data/` and `shared/CLAUDE.md` before touching `shared/`.
