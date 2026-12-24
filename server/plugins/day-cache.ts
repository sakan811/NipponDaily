import {
  dayCacheControl,
  dayCdnCacheControl,
  isDayCacheable,
} from "../utils/day-cache";
import { API_PREFIX } from "~~/shared/routes";

/**
 * Lets a CDN keep every successful GET answer until the next midnight in Japan
 * (see `server/utils/day-cache.ts`). Only a `200` is marked for the response
 * cache, and an API error is never cached; a `404` page is kept by a CDN for
 * the same time (a crawler asking for made-up paths would otherwise be
 * rendered each time, and a date that has not come yet opens at midnight). A route that already set its own `cache-control` keeps it. The same lifetime
 * goes out as `CDN-Cache-Control` for a CDN in front of the host.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("request", (event) => {
    event.context.startedAt = Date.now();
  });
  nitroApp.hooks.hook("beforeResponse", (event) => {
    const status = event.node.res.statusCode;
    if (event.method !== "GET" || (status !== 200 && status !== 404)) return;
    const path = event.path.split("?")[0] ?? "";
    if (!isDayCacheable(path)) return;
    if (status === 404 && path.startsWith(API_PREFIX)) return;
    if (getResponseHeader(event, "cache-control")) return;
    const now = Date.now();
    const startedAt = (event.context.startedAt as number | undefined) ?? now;
    // Tells the response cache this answer is the day's to keep.
    if (status === 200) event.context.dayCacheMarked = true;
    setResponseHeader(
      event,
      "cache-control",
      dayCacheControl(now, event.path, startedAt),
    );
    setResponseHeader(
      event,
      "cdn-cache-control",
      dayCdnCacheControl(now, event.path, startedAt),
    );
  });
});
