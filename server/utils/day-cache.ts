/**
 * What a response may be cached for. Every word, part and pattern
 * answer, and every server-rendered page, is the same for every reader until the
 * next midnight in Japan (the season is applied in the browser, never in the
 * HTML), so a CDN may keep it until then and no longer: the day's word opens
 * exactly at the moment the cached copy expires.
 */

import { PAST_DAY_CACHE_DAYS } from "~~/shared/endpoints";
import { DAY_MS, msUntilJstMidnight } from "~~/shared/jst";
import { API_PREFIX, ROUTES } from "~~/shared/routes";
import { todayJst } from "~~/shared/words";
import { splitQuery } from "./page-query";

/** Milliseconds as whole seconds, rounded up, at least 1. */
export const wholeSeconds = (ms: number): number =>
  Math.max(1, Math.ceil(ms / 1000));

/** The day a page or answer is about, when the path names one: `/words/<date>`,
 *  or `?date=` on the word and related endpoints. */
function dayOf(path: string): string | undefined {
  const [pathname, query] = splitQuery(path);
  const page = /^\/words\/(\d{4}-\d{2}-\d{2})$/.exec(pathname);
  if (page) return page[1];
  if (pathname !== ROUTES.dailyWord && pathname !== ROUTES.related) return;
  return new URLSearchParams(query).get("date") ?? undefined;
}

/** How many milliseconds a cache may keep the page or answer at `path`: until
 *  the next midnight in Japan, or `PAST_DAY_CACHE_DAYS` days for a day that has
 *  already passed (a crawler walks every one of them, and rendering the whole
 *  archive again each midnight is what spends the quota). The one place the
 *  lifetime is decided: the headers below and the in-process response cache
 *  (`server/utils/response-cache.ts`) both read it. */
export function dayCacheMs(
  now: number = Date.now(),
  path: string = "",
): number {
  const day = dayOf(path);
  return day && day < todayJst(new Date(now))
    ? PAST_DAY_CACHE_DAYS * DAY_MS
    : msUntilJstMidnight(now);
}

/** What is left of `dayCacheMs` in whole seconds, rounded up, at least 1. The
 *  lifetime counts from `startedAt`, when the request began: an answer begun
 *  before midnight and sent after it may hold yesterday's word, so it gets the
 *  1 second and not the whole new day. */
export function dayCacheSeconds(
  now: number = Date.now(),
  path: string = "",
  startedAt: number = now,
): number {
  return wholeSeconds(startedAt + dayCacheMs(startedAt, path) - now);
}

/** `s-maxage` only: shared caches keep it until midnight, a browser still
 *  revalidates, and there is no stale-while-revalidate, which would serve
 *  yesterday's word after the day had turned. */
export function dayCacheControl(
  now: number = Date.now(),
  path: string = "",
  startedAt: number = now,
): string {
  return `public, max-age=0, s-maxage=${dayCacheSeconds(now, path, startedAt)}`;
}

/** The same lifetime for a CDN placed in front of the host (Cloudflare reads
 *  `CDN-Cache-Control`, and a host may strip `s-maxage` before its response
 *  leaves it); a browser ignores the header. */
export function dayCdnCacheControl(
  now: number = Date.now(),
  path: string = "",
  startedAt: number = now,
): string {
  return `max-age=${dayCacheSeconds(now, path, startedAt)}`;
}

/** Paths that are not ours to cache: the build's hashed assets. */
const NEVER = [/^\/_/];

const isNeverCached = (path: string): boolean =>
  NEVER.some((re) => re.test(path)) ||
  // The owner's reviews are nobody else's to be served.
  `${path}/`.startsWith(`${ROUTES.review}/`);

/** Whether a CDN may keep the `404` at `path` for the day: any made-up address
 *  outside the API and the build's assets, one that looks like a file
 *  (`/wp-login.php`) included, since the page saying so is rendered each time. */
export const isMissCacheable = (path: string): boolean =>
  !isNeverCached(path) && !`${path}/`.startsWith(API_PREFIX);

/** A page, an API answer, the sitemap or robots.txt, as opposed to a file. */
export function isDayCacheable(path: string): boolean {
  if (isNeverCached(path)) return false;
  if (path.startsWith(API_PREFIX)) return true;
  if ([ROUTES.sitemap, ROUTES.robots].some((route) => route === path))
    return true;
  return !/\.[A-Za-z0-9]+$/.test(path);
}
