---
check: opus
fix: opus
---

## Check

Also no `pnpm data:*` without `--check`.

Read first: `docs architecture overview caching conventions`, `docs api all`, `docs error-states all`, `shared/server-only.ts`. For a feature in the scope, its chapter's section too. The scope is what the caller gives you: a path, a route, an endpoint, a feature name or a commit range. If none, hunt the whole of `app/`, `server/`, `shared/` and `scripts/`, the riskiest first (see below). Unlike the other checkers you are not limited to the diff: a bug is a bug wherever it sits in the scope.

Report only bugs you can reproduce or explain with a concrete input: a URL, a query string, a date, a word, a click sequence, a viewport, a file. "Could be a problem" is not a finding. Leave out style, naming, duplication and docs drift (other checkers own those).

Where to look, riskiest first:

1. **The upcoming-word boundary.** Any path by which a word whose day has not come in Japan reaches a response, a page, the sitemap, `og.png`, a related list, a kanji or part page, a search or a count. Try today, tomorrow, the first day, before the first day, the last written day and after it, and the hour either side of midnight in Japan (`shared/jst.ts`). Check that nothing under `app/` imports what `shared/server-only.ts` lists or `data/words`.
2. **Input handling.** Every query and route parameter the endpoints and pages accept (`shared/endpoints.ts`, `parseQuery`): missing, empty, repeated, wrong type, out of range, malformed dates (`2026-02-30`, `2026-1-1`), unknown levels, unicode and percent-encoded text, very long strings. Expect a `400` or `404` the API chapter names, never a `500` or a silent wrong answer.
3. **State on the client.** Loading, empty and error states (Error states chapter), stale results after a fast filter change, back and forward navigation, URL state that does not round-trip, hydration mismatches between server and client render, switches that keep or leak state they should not (practice switches store nothing), season and colour-mode picks.
4. **Logic.** Off-by-one in ranges and pagination, sort stability, `any`/`all` filter semantics, timezone arithmetic, null or missing fields in an entry, empty arrays, division by zero in counts, unhandled promise rejections, `await` missing, listeners or timers never cleaned up.
5. **Scripts.** `scripts/` parsers on edge-case source lines, pins and caches, exit codes on failure.

How to prove a bug, cheapest first: read the code path end to end; run the unit tests for the area (`pnpm vitest run <files>`); write a throwaway script or test under `$TMPDIR` and run it with `node --experimental-strip-types` or `pnpm vitest run --root . <file>`; for request-level behaviour, `pnpm build` then start `node .output/server/index.mjs` on a free port and `curl` it, and stop the server when done. Run `pnpm test:run` once if the scope is the whole repo and report any failure as a finding.

A behaviour the docs chapters describe as intended is not a bug. If the code and a chapter disagree and you cannot tell which is right, report it as a finding with fix `NEEDS HUMAN: decide which is intended`.

## Fix

Read first: `docs architecture overview caching conventions`, `docs api all`, `docs error-states all`, `shared/server-only.ts`.

For each finding, in order:

1. **Reproduce it first.** Add a test that fails on the current code with the finding's input: a unit test under `test/unit/`, a server or shared test under `test/server/`, or a Playwright spec under `e2e/` when only a browser shows it. Put it beside the existing tests for that file and follow their style. Run it and see it fail. If you cannot make it fail, the finding is not confirmed: do not change code, list it under NEEDS HUMAN with what you tried.
2. **Fix the cause, not the symptom.** Reuse the existing helper (`ok`, `notFound`, `parseQuery`, `useApiData`, `shared/jst.ts`, the `shared/` module that owns a constant) rather than adding a second copy. A boundary leak is fixed on the server, never by hiding it in the page. An error answer uses the status the API chapter names.
3. **Run the test again** and see it pass, then run the tests for the touched area.
4. **Keep the docs true.** If the fix changes what a chapter says (a status code, a state in Error states, an endpoint's answer), update that chapter in the same change.

Verification command: `pnpm type-check && pnpm exec eslint . && pnpm exec prettier . --check && pnpm vitest run`.
