---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs architecture the-app caching`. Measure before you claim: compare against `main`, never against a number from memory.

1. Client weight: run `pnpm build` and compare the client bundle size and the largest chunks with `main`; report a regression and the import that caused it. Nothing under `app/` may import `data/words` or the modules in `shared/server-only.ts` (they would ship to the browser).
2. Dependencies: report a new dependency whose size or runtime cost is out of proportion to its use, or one that loads from the network.
3. Fonts and images: fonts are self-hosted and subset (see `@fontsource` and `scripts/`), use `font-display`, and preload only what the first paint needs; images have dimensions, modern formats and lazy loading below the fold.
4. Rendering: no layout shift from late content, expensive work in `computed` or watchers on large lists, `v-for` without a stable key over big arrays, or hydration mismatches; heavy components below the fold are lazy.
5. Server and caching: routes in `server/` reuse `ok`/`notFound`/`parseQuery`, avoid re-reading or re-parsing data per request, and set cache headers consistent with the architecture chapter.
6. Report the ranked top few costs; do not pad the list with micro-optimizations.

## Fix

Read first: `docs architecture the-app caching`. Never add a third-party script, font, embed or analytics to gain speed. If a fix would change behaviour or a documented limit, do not guess: leave it unfixed and list it under NEEDS HUMAN.

When done, re-measure what the finding measured, then run the verification command. Add `<before -> after>` to each FIXED line.

Lazy-load or split heavy code, move work to the server or build step, reuse existing helpers and caches, add image dimensions and `font-display`, and drop dead imports. A fix that does not measurably help is not a fix; report it under NEEDS HUMAN. Verification command: `pnpm build && pnpm test:run`.
