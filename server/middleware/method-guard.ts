import { API_PREFIX } from "~~/shared/routes";
import { notFound } from "../utils/api-response";

/**
 * Answers `405` with `Allow: GET, HEAD` for any other method on a page, a file
 * or a share image. `/api` answers the short JSON `404` for every method
 * other than `GET` and `HEAD`, also on a path an endpoint owns for `GET` only
 * (`server/api/[...path].ts` answers the unknown ones alike). It sorts before the rate limiter and the
 * response cache, so neither sees a request that cannot be served.
 */
export default defineEventHandler((event) => {
  const method = (event.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") return;
  const path = event.path.split("?")[0] ?? "";
  if (`${path}/`.startsWith(API_PREFIX)) throw notFound("No such endpoint.");
  setResponseHeader(event, "allow", "GET, HEAD");
  throw createError({
    statusCode: 405,
    statusMessage: "Method Not Allowed",
    data: { error: "Use GET or HEAD." },
  });
});
