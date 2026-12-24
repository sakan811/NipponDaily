import { API_PREFIX, ROUTES } from "~~/shared/routes";
import { methodNotAllowed, notFound } from "../utils/api-response";

/**
 * Answers `405` with `Allow: GET, HEAD` for any other method on a page, a file
 * or a share image. `POST` reaches the owner's reviews and practice alone. `/api` answers the short JSON `404` for every method
 * other than `GET` and `HEAD`, also on a path an endpoint owns for `GET` only
 * (`server/api/[...path].ts` answers the unknown ones alike). A `HEAD` is
 * routed as the `GET` it asks about. It sorts before the rate limiter and the
 * response cache, so neither sees a request that cannot be served.
 */
export default defineEventHandler((event) => {
  const method = (event.method || "GET").toUpperCase();
  if (method === "GET") return;
  if (method === "HEAD") {
    // The router matches the raw request's method, and routes are `GET` ones.
    // Node settled that no body is sent when the request came in, and
    // `event.method` was read above and stays `HEAD`.
    event.node.req.method = "GET";
    return;
  }
  const path = event.path.split("?")[0] ?? "";
  // The two routes that take an answer; they check who sends it.
  if (method === "POST" && (path === ROUTES.review || path === ROUTES.practice))
    return;
  if (`${path}/`.startsWith(API_PREFIX)) throw notFound("No such endpoint.");
  setResponseHeader(event, "allow", "GET, HEAD");
  throw methodNotAllowed("Use GET or HEAD.");
});
