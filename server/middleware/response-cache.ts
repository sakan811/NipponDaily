import { isDayCacheable } from "../utils/day-cache";
import {
  buildCachedResponse,
  createResponseCache,
  responseCacheKey,
  serveCached,
  storableHeaders,
  type CacheRequest,
} from "../utils/response-cache";
import { RESPONSE_CACHE_MAX_ENTRY_BYTES } from "~~/shared/limits";

const cache = createResponseCache();

const header = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value.join(", ") : value;

/**
 * Serves a page or answer from memory when the same one was rendered earlier
 * today (see `server/utils/response-cache.ts`), and otherwise lets the route
 * render it and keeps what it sent. Runs after the rate limiter, so a hit still
 * counts against an address. Only a request from the network is cached: a page
 * asking the API in-process (`$fetch`) is left to the day memos. Only a `200`
 * whose `cache-control` the day-cache plugin set is kept, so an error, or a
 * route that chose its own caching, never is.
 */
export default defineEventHandler((event) => {
  const { req, res } = event.node;
  if (event.method !== "GET" || "__unenv__" in req) return;
  if (!isDayCacheable(event.path.split("?")[0] ?? "")) return;
  if (req.headers.authorization || req.headers.range) return;

  // With a canonical origin set, no page reads the host, so leaving it out of
  // the key stops made-up Host headers from filling the cache with copies.
  const fixedOrigin = Boolean(
    String(useRuntimeConfig(event).public?.siteUrl ?? "").trim(),
  );
  const request: CacheRequest = {
    path: event.path,
    host: fixedOrigin ? undefined : header(req.headers.host),
    forwardedHost: fixedOrigin
      ? undefined
      : header(req.headers["x-forwarded-host"]),
    forwardedProto: fixedOrigin
      ? undefined
      : header(req.headers["x-forwarded-proto"]),
    acceptEncoding: header(req.headers["accept-encoding"]),
    ifNoneMatch: header(req.headers["if-none-match"]),
  };
  const key = responseCacheKey(request);
  if (!key) return;

  const now = Date.now();
  const entry = cache.get(key, now);
  if (entry) {
    const hit = serveCached(entry, request, now);
    setResponseStatus(event, hit.status);
    setResponseHeaders(event, hit.headers);
    return hit.body ?? "";
  }

  setResponseHeader(event, "x-cache", "miss");
  appendResponseHeader(event, "vary", "Accept-Encoding");

  // Keep what the route sends. `now` is when the request began, so a page that
  // started before midnight is never kept past it.
  const chunks: Buffer[] = [];
  let size = 0;
  const take = (chunk: unknown, encoding: unknown) => {
    if (typeof chunk !== "string" && !(chunk instanceof Uint8Array)) return;
    const buffer =
      typeof chunk === "string"
        ? Buffer.from(
            chunk,
            typeof encoding === "string"
              ? (encoding as BufferEncoding)
              : "utf8",
          )
        : Buffer.from(chunk);
    size += buffer.length;
    if (size <= RESPONSE_CACHE_MAX_ENTRY_BYTES) chunks.push(buffer);
  };
  const write = res.write.bind(res) as (...args: unknown[]) => boolean;
  const end = res.end.bind(res) as (...args: unknown[]) => typeof res;
  res.write = ((chunk: unknown, ...rest: unknown[]) => {
    take(chunk, rest[0]);
    return write(chunk, ...rest);
  }) as typeof res.write;
  res.end = ((chunk?: unknown, ...rest: unknown[]) => {
    take(chunk, rest[0]);
    const done = end(chunk, ...rest);
    if (
      res.statusCode === 200 &&
      event.context.dayCacheMarked &&
      size <= RESPONSE_CACHE_MAX_ENTRY_BYTES
    ) {
      const headers = storableHeaders(res.getHeaders());
      if (headers)
        void buildCachedResponse({
          path: event.path,
          startedAt: now,
          headers,
          body: Buffer.concat(chunks),
        })
          .then((built) => built && cache.set(key, built, Date.now()))
          .catch(() => {});
    }
    return done;
  }) as typeof res.end;
});
