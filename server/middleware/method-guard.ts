import { API_PREFIX, ROUTES } from "~~/shared/routes";
import { methodNotAllowed, notFound } from "../utils/api-response";

/** The routes that save or take back an answer; they check who sends it. */
const TAKES_POST: ReadonlySet<string> = new Set([
  ROUTES.review,
  ROUTES.undo,
  ROUTES.practice,
]);

/**
 * Answers `405` with `Allow: GET, HEAD` for any other method on a page, a file
 * or a share image. `POST` reaches the reviews, their undo and practice alone. `/api` answers the short JSON `404` for every method
 * other than `GET` and `HEAD`, also on a path an endpoint owns for `GET` only
 * (`server/api/[...path].ts` answers the unknown ones alike). A `HEAD` is
 * routed as the `GET` it asks about. It sorts before the rate limiter and the
 * response cache, so neither sees a request that cannot be served.
 */
export default defineEventHandler((event) => {
  const method = (event.method || "GET").toUpperCase();
  if (method === "GET") return;
  if (method === "HEAD") {
    // Every route is a `GET` one, and h3's router goes by the method the event
    // remembers. The raw request keeps `HEAD`, and Node, which read it when the
    // request came in, sends the headers and no body.
    event._method = "GET";
    return;
  }
  const path = event.path.split("?")[0] ?? "";
  if (method === "POST" && TAKES_POST.has(path)) return;
  if (`${path}/`.startsWith(API_PREFIX)) throw notFound("No such endpoint.");
  setResponseHeader(event, "allow", "GET, HEAD");
  throw methodNotAllowed("Use GET or HEAD.");
});
