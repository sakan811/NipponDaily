import { API_PREFIX, ROUTES } from "~~/shared/routes";
import { errorBody } from "../utils/api-response";
import { requestHeadersFor } from "../utils/security-headers";

/** Routes that answer JSON or a file, and any method but GET and HEAD: their
 *  errors are the short JSON of `errorBody`. Pages keep Nuxt's error page. */
const isPlainRoute = (path: string, method: string) =>
  (method !== "GET" && method !== "HEAD") ||
  `${path}/`.startsWith(API_PREFIX) ||
  path === ROUTES.shareImage ||
  path === ROUTES.robots ||
  path === ROUTES.sitemap;

/**
 * Nitro's JSON error body repeats the whole request URL. Here the errors of
 * `/api` and the other non-page routes are answered without it, in one place.
 */
export default defineNitroPlugin((nitroApp) => {
  const options = nitroApp.h3App.options;
  const previous = options.onError;
  options.onError = (error, event) => {
    const path = event.path.split("?")[0] ?? "";
    if (!previous || !isPlainRoute(path, event.method))
      return previous?.(error, event);
    nitroApp.captureError(error, { event, tags: ["request"] });
    const body = errorBody(error);
    if (error.unhandled || error.fatal)
      console.error(`[request error] [${event.method}] ${path}\n`, error);
    setResponseStatus(event, body.statusCode, body.statusMessage);
    setResponseHeaders(event, {
      ...requestHeadersFor(event),
      "content-type": "application/json",
      "cache-control": "no-store",
    });
    return send(event, JSON.stringify(body, null, 2));
  };
});
