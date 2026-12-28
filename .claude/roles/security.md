---
check: opus
fix: sonnet
---

## Check

Also never run `pnpm audit --fix`, `pnpm update` or `pnpm add`. Probe only the app you start yourself on a free local port, send requests to nothing else, and stop only the process you started.

Read first: `docs architecture overview reviews caching`, `docs api all`, `shared/server-only.ts`. With no scope, review `server/`, `shared/`, `supabase/`, `nuxt.config.ts`, the rendering code in `app/` and `package.json`, plus `git diff main` and untracked files, riskiest first.

Report only what you can show: a file and line, or a request and its response, with the exact input. Leave out style, duplication and docs drift. Never print a secret in full: show the first four characters and the length.

1. **Input.** Every `/api` handler reads query and params through `parseQuery`; each value has a type, a length cap, an allowed set and, for numbers, lower and upper bounds. Try long strings, `%00`, `..%2f`, repeated keys, negative or huge numbers, `__proto__`. Bad input answers `400` or `404` in the documented shape, never `500`.
2. **Injection and XSS.** Search `app/` for `v-html`, `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `href`/`src` bound to URL or data values (`javascript:`, `data:`), and `target="_blank"` without `rel="noopener noreferrer"`; trace each hit. Anything that builds HTML, SVG, XML or a header from a request value (share image, sitemap, feed) must escape it, and headers take no newline.
3. **Headers.** Read `server/plugins/response-headers.ts`, `routeRules` and the middleware, then start the built server and read real headers for a page, an API call, an error and a static file: CSP (no `unsafe-eval`; `unsafe-inline` only where the docs explain it; `connect-src`, `img-src`, `font-src`, `frame-ancestors`, `base-uri` closed), `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-*`, HSTS over HTTPS, no wildcard CORS beyond public read-only data, no `Server` or `X-Powered-By` detail, and `Cache-Control` and `Vary` that cannot poison the cache.
4. **Error leaks.** `404`, `400`, `405` and a forced `500` show no stack, path, module, version or query text. Other methods on a read-only route answer `405` or the documented answer.
5. **Abuse limits.** The rate limit (`server/middleware/rate-limit.ts`, `server/utils/client-ip.ts`) cannot be dodged by a spoofed forwarding header; the rate-limit store and the caches are bounded, so distinct query strings cannot grow memory. Look for ReDoS regexes, work that scales with a user number, and uncapped image generation.
6. **Boundary.** `app/` imports nothing from `shared/server-only.ts` or `data/words`. Build, then search `.output/public` for an upcoming day's word and for those modules' strings. A future date requested through any route or API must not reveal it.
7. **Paths.** No request value joined into a file path, a fetched URL (SSRF) or a redirect; no static directory serving source, `.env`, `.git` or non-public `data/`.
8. **Secrets and dependencies.** `git grep -nE` tracked files and the built output for keys and tokens. Run `pnpm audit --prod` and report each advisory that reaches shipped code with package, severity and fixed version. No dependency or script may load from the network at runtime; workflows use pinned actions, least permission and never print a secret.
9. **Client storage.** `localStorage`, `sessionStorage` and cookies hold nothing identifying and are never read back into HTML unescaped.
10. **Database.** Each new file in `supabase/migrations/`: row level security on every table, nothing granted to `anon` or `authenticated`, `search_path` set in every function, no text built into SQL, and existing rows kept. `test/server/migrations.test.ts` holds the first three.
11. Run `pnpm vitest run test/server` and report failures.

## Fix

Never weaken a protection to make a test pass (no wider CSP, no removed limit, no skipped test). A fix that needs a product decision (a feature removed, a limit users would feel), a secret to be rotated, a dependency major bump, or a change to the host or CI settings is not yours: leave it unfixed and list it under NEEDS HUMAN. A secret is never repeated in your reply: show its first four characters and its length.

Follow Memory in `CLAUDE.md`; use `NODE_OPTIONS=--max-old-space-size=1500` for `pnpm type-check`.

Read first: `docs architecture overview reviews caching`, `docs api all`, `shared/server-only.ts`.

For each finding, in order:

1. **Reproduce it first.** Add a test that fails on the current code with the finding's input: under `test/server/` (or `test/server/api/`) for an endpoint, header or helper, `test/unit/` for a component, `e2e/` only when a browser shows it. Follow the style of the tests beside it. Run it and see it fail. If you cannot make it fail, the finding is not confirmed: change no code and list it under NEEDS HUMAN with what you tried.
2. **Fix the cause.** Reuse the existing helper (`ok`, `notFound`, `badRequest`, `parseQuery`, the bounded map, `client-ip`, the `shared/` module that owns a limit) rather than a second copy. A limit or allowed set lives once in its `shared/` module, and `test/server/single-source.test.ts` guards it, so add a case there for a constant you centralize.
3. **Run the test again** and see it pass, then run the tests for the touched area.
4. **Keep the docs true.** If the fix changes a status code, a limit, a header or a state a chapter names, update that chapter in the same change, from the owning module. Do not describe the weakness or the exploit in the docs: state the behaviour only.

Verification command: `pnpm type-check && pnpm exec eslint . && pnpm exec prettier . --check && pnpm vitest run test/server`.
