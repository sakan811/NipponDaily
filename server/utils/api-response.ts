import type { H3Event } from "h3";
import type { ApiResponse } from "~~/types/index";

/** The envelope every JSON answer is wrapped in: `{ success, data, timestamp }`. */
export const ok = <T>(data: T): ApiResponse<T> => ({
  success: true,
  data,
  timestamp: new Date().toISOString(),
});

const httpError = (
  statusCode: number,
  statusMessage: string,
  error: string,
  reason?: string,
) =>
  createError({
    statusCode,
    statusMessage,
    data: reason === undefined ? { error } : { error, reason },
  });

/** The `404` every endpoint answers with when what was asked for is not there. */
export const notFound = (message: string) =>
  httpError(404, "Not Found", message);

/** The `403` a refused client gets. */
export const forbidden = (message: string) =>
  httpError(403, "Forbidden", message);

/** The `502` an answer gets when a service behind the server failed, with a
 *  `reason` when the page tells that failure apart. */
export const badGateway = (message: string, reason?: string) =>
  httpError(502, "Bad Gateway", message, reason);

/** The `405` a method the route does not serve gets. */
export const methodNotAllowed = (message: string) =>
  httpError(405, "Method Not Allowed", message);

/** The `429` the rate limiter and the share-image budget answer with: when to
 *  ask again, and never cached. Throw what it returns. */
export const tooManyRequests = (
  event: H3Event,
  retryAfter: number,
  message: string,
) => {
  setResponseHeader(event, "retry-after", retryAfter);
  setResponseHeader(event, "cache-control", "no-store");
  return createError({
    statusCode: 429,
    statusMessage: "Too Many Requests",
    data: { error: message },
  });
};

/** The `400` every endpoint answers with when the request itself is wrong. */
export const badRequest = (message: string, details?: unknown) =>
  createError({
    statusCode: 400,
    statusMessage: "Bad Request",
    data:
      details === undefined ? { error: message } : { error: message, details },
  });

/** The JSON body of an error on `/api` and the other non-page routes: the
 *  fields Nitro's own error body has, without `url` (so no request value is
 *  echoed) and without the stack. An unhandled error shows no message. */
export const errorBody = (error: {
  statusCode?: number;
  statusMessage?: string;
  message?: string;
  data?: unknown;
  unhandled?: boolean;
  fatal?: boolean;
}) => {
  const hidden = Boolean(error.unhandled || error.fatal);
  return {
    error: true,
    statusCode: error.statusCode || 500,
    statusMessage: error.statusMessage || "Server Error",
    message: hidden ? "Server Error" : error.message,
    data: hidden ? undefined : error.data,
  };
};
