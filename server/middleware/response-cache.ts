import { onServerlessHost } from "~~/shared/host";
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
  // On a serverless host the network in front caches and compresses, and an instance is
  // short-lived, so a copy kept here would almost never be read.
  if (onServerlessHost()) return;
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

  // Hold what the route sends, compress it once, keep it and serve the same
  // variant a hit would, so the first reader (often the proxy in front) gets
  // the small body too. `now` is when the request began, so a page that
  // started before midnight is never kept past it. A response that is not
  // ours to keep (decided when it starts to be written) passes through as is.
  const write = res.write.bind(res) as (...args: unknown[]) => boolean;
  const end = res.end.bind(res) as (...args: unknown[]) => typeof res;
  const chunks: Buffer[] = [];
  const callbacks: Array<() => void> = [];
  let size = 0;
  let decided: "hold" | "pass" | undefined;
  let storable: Record<string, string> | undefined;

  const decide = () => {
    if (decided) return;
    storable =
      res.statusCode === 200 && event.context.dayCacheMarked
        ? storableHeaders(res.getHeaders())
        : undefined;
    decided = storable ? "hold" : "pass";
    if (decided === "pass") {
      res.write = write as typeof res.write;
      res.end = end as typeof res.end;
    }
  };
  const take = (chunk: unknown, rest: unknown[]) => {
    // `end(callback)` and `write(callback)` pass the callback first.
    if (typeof chunk === "function") callbacks.push(chunk as () => void);
    for (const arg of rest)
      if (typeof arg === "function") callbacks.push(arg as () => void);
    if (typeof chunk !== "string" && !(chunk instanceof Uint8Array)) return;
    const encoding = rest[0];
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
    chunks.push(buffer);
  };
  const flush = (body: Buffer) => {
    const done = callbacks.splice(0);
    end(body, () => done.forEach((cb) => cb()));
  };

  res.write = ((chunk: unknown, ...rest: unknown[]) => {
    decide();
    if (decided === "pass") return write(chunk, ...rest);
    take(chunk, rest);
    return true;
  }) as typeof res.write;
  res.end = ((chunk?: unknown, ...rest: unknown[]) => {
    decide();
    if (decided === "pass") return end(chunk, ...rest);
    take(chunk, rest);
    const body = Buffer.concat(chunks);
    if (size > RESPONSE_CACHE_MAX_ENTRY_BYTES || !storable) {
      flush(body);
      return res;
    }
    buildCachedResponse({
      path: event.path,
      startedAt: now,
      headers: storable,
      body,
    })
      .then((built) => {
        if (!built) return flush(body);
        cache.set(key, built, Date.now());
        const hit = serveCached(built, request, Date.now());
        for (const name of ["content-length", "etag", "content-encoding"])
          res.removeHeader(name);
        res.statusCode = hit.status;
        for (const [name, value] of Object.entries(hit.headers))
          res.setHeader(name, value);
        // The first reader's answer is a miss, whatever variant it carries.
        res.setHeader("x-cache", "miss");
        if (hit.body === null) {
          const done = callbacks.splice(0);
          end(() => done.forEach((cb) => cb()));
        } else flush(hit.body);
      })
      .catch(() => flush(body));
    return res;
  }) as typeof res.end;
});
