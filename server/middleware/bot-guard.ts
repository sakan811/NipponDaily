import { isScraper } from "../utils/page-query";
import { ROUTES } from "~~/shared/routes";
import { SCRAPER_AGENTS } from "~~/shared/sitemap";

/**
 * Answers `403` to a scraper robots.txt already turned away (the list is
 * `SCRAPER_AGENTS`), so one that ignores the file costs a few microseconds, not
 * a render. `robots.txt` itself stays open, so a scraper can read the rule.
 * Never cached: a copy keyed on the URL would be served to everyone.
 */
export default defineEventHandler((event) => {
  const path = event.path.split("?")[0] ?? "";
  if (path === ROUTES.robots) return;
  if (!isScraper(getRequestHeader(event, "user-agent"), SCRAPER_AGENTS)) return;
  setResponseHeader(event, "cache-control", "no-store");
  throw createError({
    statusCode: 403,
    statusMessage: "Forbidden",
    data: { error: "This site's robots.txt does not allow that crawler." },
  });
});
