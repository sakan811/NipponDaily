# CLAUDE.md

NipponDaily is a personal JLPT study app. Public text is about learning. It can
say Vercel hosts it with no sign-up, never its address or owner.

Knowledge is in the in-app docs (`app/pages/docs/<slug>.vue`); do not restate it
here or in code comments.
Agents: `.claude/README.md`.

## Look, do not guess

Read parts, not whole files. A path, export, command, flag, limit or version you
state was seen in a file or output, not recalled. Not found is an answer.

- `node .claude/look.mjs docs [<slug> [<section>...]]`: the docs as text by section; no arguments: the index
- `node .claude/look.mjs map <path>...`: what each file is for and exports, by line

## Rules

### Repo

`.claude/guard.mjs` refuses breaks of 1, 2, 7.

1. **Branch first.** Never change `main`.
2. **pnpm only** (`pnpm exec`, not npx).
   Commit or push only when asked. Rebase merge only. Commit style: Housekeeping in `.claude/README.md`.

### Source code

3. **Server-only boundary.** Nothing under `app/` imports a module listed in `shared/server-only.ts` or `data/words`.
4. **Facts live in code.** Never type a number, version, count, size or list of names into `app/` or the README. Read it from its owner (`shared/limits.ts`, `stack.ts`, `audio.ts`, `sources.ts`, `endpoints.ts`, `package.json`, `countWord()` in `shared/count.ts`); else generate it into the README with `pnpm docs:sync` (never edit between `<!-- docs:begin … -->` markers); else type it once and add a case to `test/server/docs-claims.test.ts`. Wrap commands and paths in `<code>` (backticks in table strings).
5. **One implementation (DRY).** Reuse before writing a second copy: `ok`/`notFound`/`parseQuery` (`server/utils/`), `useApiData`, `AppShell`, `scripts/lib/`. A constant the rules turn on lives in its `shared/` module; add a case to `test/server/single-source.test.ts` when you centralize one.
6. **Keep docs in step.** One owner chapter per topic; update it in the same change (`test/server/docs-sync.test.ts` catches drift). Write plainly (`docs development wording`): `pnpm wording <file>` lists hard text.

### Data, accuracy, citation, privacy

7. **Never hand-edit generated data** (`data/words/`, `data/reference/`): fix the source or parser. Nor a migration on `main`: add one.
8. **AI never supplies** a reading, meaning, level, layer, morpheme split or etymology. It may pick words, draft headlines and write code. Hand such a fix to a human.
9. **Cite what you show.** A page that shows a source's data shows its credit line from `shared/sources.ts`, never retyped; add it in the same change.
10. **Nothing leaves the app.** No export, download, analytics, form or third-party script, font, embed (not `/review`).

### Visual and device compatibility

Run `pnpm visual`, open its contact sheets and fix what
looks wrong. Run the reader test (`docs development visual-and-reader-testing`)
before and after a change. Add a playtest to
`scripts/lib/visual-flows.mjs` for each fixed problem.

### Agentic development

11. **Public text never mentions the AI tooling** (agents, skills, commands, `.claude`). `test/server/docs-private.test.ts` holds README, docs and app copy to it.

Memory: size every heavy job to the machine.

- Heavy jobs: build, `pnpm visual`, browser, full test run, sub-agent. One at a time; never two builds in one tree.
- Before one, read `free -m` (`available`) and `nproc`; if little is free, stop other jobs first.
- Cap it so the job dies instead of the machine: `systemd-run --user --scope -q -p MemoryMax=<cap> -p MemorySwapMax=<cap/4> timeout 600 <cmd>`. Set `<cap>` to about 40% of available memory, never above it. If it dies at the cap, leave that check to CI.
- Without `systemd-run`, use `ulimit -d`, a container limit, or skip the run.
- Prefer `pnpm vitest run <file>` over `pnpm test:run`.

## Commands

- `pnpm check-qa`: lint, format (both write), type-check, build, tests: before reporting done
- `pnpm test:guards`: the rules as tests, after each slice
- `pnpm test:run`: all, with a build
- `pnpm lint`, `pnpm format`, `pnpm type-check`: single gates (the first two write)
- `pnpm visual`: browser sweep; `--quick` while working, default before done, `--full` for all seasons; `--out` to the scratchpad, never the repo
- `pnpm docs:sync` / `docs:check`: regenerate / verify README regions; `pnpm data:*`: data

## Where to read what

Sections for `look.mjs docs`:

- what the app is, copy, a principle: `core-theme what-the-app-is principles`
- where code lives, caching, reviews: `architecture overview`, then its section
- a word, a source, a month: `data-integrity ai`, `authoring commands`, then `adding-a-month`, `correcting-a-word-s-form-reading-or-meaning` or `refreshing-the-sources`
- UI, colour, seasons: `core-theme principles`, `color-palette how-the-tokens-work`, `seasons controls`, `error-states all`
- a feature or endpoint: `features all`, its section in `words` or `learning`, `api endpoints`
- commands, tests, docs, release: `development commands`, `tests`, `docs`, `releases`

Read `data/CLAUDE.md` before touching `data/` and `shared/CLAUDE.md` before touching `shared/`.
