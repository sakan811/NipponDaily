---
check: sonnet
fix: sonnet
---

## Check

Read first: `docs development hosting-serverless`, `docs architecture caching`, `shared/host.ts`, `nuxt.config.ts`, `vercel.json`.

Plan limits change. Never quote a limit from memory: fetch the current Hobby limits and fair-use rules with `curl -sL https://vercel.com/docs/limits` (and the pricing page it links), name the page and date you read, and report any limit you could not confirm as VERIFY. Never type a limit into the repo.

For each aspect, say what the app does, what it costs on the free plan, and the cheapest safe change. Rank by cost saved.

1. Compute: which routes run a function per request versus served from the CDN; per-request CPU, memory and duration; cold starts; whether data is parsed or read from disk per request instead of once per instance.
2. Caching: `Cache-Control`, `s-maxage` and `CDN-Cache-Control` per route class (day pages, past days, API, static, errors); `stale-while-revalidate`; ETag and 304; whether a request that could be a CDN hit reaches a function.
3. Bandwidth: transfer per page view (HTML, JS, CSS, fonts, audio, GIFs, API JSON); compression the host applies; oversized assets; audio and images fetched only on demand.
4. Prerendering and incremental rendering: which pages are built ahead, how many, their effect on build time and deployment size, and any ISR or revalidation writes and reads.
5. Build: build minutes, memory, output size and file count against the plan's limits; the `ignoreCommand` for branch builds; wasted preview deployments; dependencies that bloat the function bundle.
6. Abuse and spend: bot, scraper and unbounded-query cost (rate limits, query caps, cache-key blowup from made-up hosts or query strings) that could burn the quota.
7. Cleanliness: no analytics, speed insights, image optimization, edge config or other host add-on that breaks the no-third-party rule or spends quota.

Measure before you claim: use the existing `.output/` read-only, or `pnpm build` with `VERCEL=1` only if memory allows (read `free` first; never two builds in one tree). Report the ranked top costs and what you could not measure.

## Fix

Read first: `docs development hosting-serverless`, `docs architecture caching`, `shared/host.ts`. Never add a third-party script, analytics, speed insights, image service or host add-on. Never type a plan limit into the repo; read values from their `shared/` owner. If a fix would change behaviour, a documented limit or the data shown to readers, leave it unfixed and list it under NEEDS HUMAN.

When done, re-measure what the finding measured, then run the verification command. Add `<before -> after>` to each FIXED line, and keep the hosting chapter in step in the same change.

Move work from per-request functions to the CDN or the build, set cache headers through their existing owners in `shared/` and `server/utils/`, trim function bundle and build work, cap unbounded queries and cache keys, and drop dead weight. A fix that does not measurably cut compute, bandwidth or build cost is not a fix; report it under NEEDS HUMAN. Verification command: `pnpm build && pnpm test:run`.
