import { cleanPagePath } from "../utils/page-query";
import { isDayCacheable } from "../utils/day-cache";
import { PAGE_QUERY_KEYS } from "~~/shared/explore-query";
import { API_PREFIX } from "~~/shared/routes";

/**
 * Sends a page request with a trailing slash, or a query parameter its path
 * does not read, to the same page without it (`server/utils/page-query.ts`), so a crawler cannot make the
 * host render one page over and over by changing a made-up parameter. The
 * redirect is cached for a day by a CDN. The API and files are left alone: the API
 * validates its own queries.
 */
export default defineEventHandler((event) => {
  if (event.method !== "GET" && event.method !== "HEAD") return;
  const path = event.path.split("?")[0] ?? "";
  if (path.startsWith(API_PREFIX)) return;
  if (!isDayCacheable(path) && !(path in PAGE_QUERY_KEYS)) return;
  const clean = cleanPagePath(event.path);
  if (clean === undefined) return;
  setResponseHeader(
    event,
    "cache-control",
    "public, max-age=0, s-maxage=86400",
  );
  return sendRedirect(event, clean, 301);
});
