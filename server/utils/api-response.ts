import type { ApiResponse } from "~~/types/index";

/** The envelope every JSON answer is wrapped in: `{ success, data, timestamp }`. */
export const ok = <T>(data: T): ApiResponse<T> => ({
  success: true,
  data,
  timestamp: new Date().toISOString(),
});

/** The `404` every endpoint answers with when what was asked for is not there. */
export const notFound = (message: string) =>
  createError({
    statusCode: 404,
    statusMessage: "Not Found",
    data: { error: message },
  });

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
