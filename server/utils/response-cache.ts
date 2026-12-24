/**
 * An in-process cache of the pages and answers `isDayCacheable` names, for a
 * host with nothing in front of the Node server (or a proxy that does not cache).
 * Every successful `GET` of those is the same for every reader until the next
 * midnight in Japan, so the first request renders it and the rest are served
 * from memory. The lifetime is the one `server/utils/day-cache.ts` gives the
 * `s-maxage` header (`dayCacheMs`), so the two cannot disagree: a copy is
 * dropped at the moment the day's word opens, and a past day's page keeps its
 * longer life.
 *
 * Each entry is compressed once, when it enters the cache (brotli and gzip),
 * and a hit serves the stored encoding the reader asked for, so a hit costs a
 * map lookup and a write. A proxy in front of the server sees `Vary:
 * Accept-Encoding`, an `ETag` and the same `Cache-Control` a CDN reads, and can
 * pass it all through.
 *
 * The cache is bounded (`RESPONSE_CACHE_MAX_*` in `shared/limits.ts`, least
 * recently used first). It never holds an error, a response with a cookie, an
 * encoding of its own or a `Vary` beyond `Accept-Encoding`. The app has no
 * per-reader state, so a cookie never changes an answer; the host the page was
 * built for does (absolute canonical URLs), so it is part of the key.
 */

import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import {
  RESPONSE_CACHE_MAX_BYTES,
  RESPONSE_CACHE_MAX_ENTRIES,
  RESPONSE_CACHE_MAX_ENTRY_BYTES,
  RESPONSE_CACHE_MIN_COMPRESS_BYTES,
} from "~~/shared/limits";
import { dayCacheControl, dayCacheMs, dayCdnCacheControl } from "./day-cache";
import { splitQuery } from "./page-query";

const brotli = promisify(brotliCompress);
const gz = promisify(gzip);

/** A key longer than this is never cached (a client spelling endless queries). */
const MAX_KEY_LENGTH = 2048;

/** The response headers a hit repeats; the lifetime, encoding and validators
 *  are written fresh on every hit. */
const KEPT_HEADERS = [
  "content-type",
  "content-language",
  "link",
  "x-robots-tag",
] as const;

export type Encoding = "br" | "gzip";

interface Variant {
  /** Absent for the plain body. */
  encoding?: Encoding;
  body: Buffer;
  etag: string;
}

export interface CachedResponse {
  /** Epoch ms after which the copy must not be served. */
  expiresAt: number;
  headers: Record<string, string>;
  /** The plain body first, then each encoding that came out smaller. */
  variants: Variant[];
  bytes: number;
}

/** What a request asks of the cache. */
export interface CacheRequest {
  /** `event.path`: the path with its query, as asked. */
  path: string;
  host?: string;
  forwardedHost?: string;
  forwardedProto?: string;
  acceptEncoding?: string;
  ifNoneMatch?: string;
}

/** What a hit answers with. */
export interface CacheHit {
  status: 200 | 304;
  headers: Record<string, string>;
  body: Buffer | null;
}

/** The key of a request, or `undefined` when it must not be cached. The query's
 *  parameters are sorted, so two spellings of one query share an entry; the
 *  host and forwarding headers are in the key because pages carry absolute URLs
 *  built from them. */
export function responseCacheKey(req: CacheRequest): string | undefined {
  const [pathname, query] = splitQuery(req.path);
  const params = new URLSearchParams(query);
  params.sort();
  const q = params.toString();
  const key = [
    req.host ?? "",
    req.forwardedHost ?? "",
    req.forwardedProto ?? "",
    q ? `${pathname}?${q}` : pathname,
  ].join("|");
  return key.length > MAX_KEY_LENGTH ? undefined : key;
}

/** The encodings an `Accept-Encoding` header allows, best first: brotli, then gzip. */
export function acceptedEncodings(header: string | undefined): Encoding[] {
  if (!header) return [];
  const q = new Map<string, number>();
  for (const part of header.split(",")) {
    const [name = "", ...params] = part.trim().toLowerCase().split(";");
    const given = params
      .map((p) => /^\s*q\s*=\s*([\d.]+)\s*$/.exec(p)?.[1])
      .find((v) => v !== undefined);
    q.set(name.trim(), given === undefined ? 1 : Number(given));
  }
  const ok = (name: string) => (q.get(name) ?? q.get("*") ?? 0) > 0;
  return (["br", "gzip"] as const).filter(ok);
}

const COMPRESSIBLE =
  /^(?:text\/|application\/(?:json|xml|javascript)|[^;]*\+(?:json|xml))/i;

/** The headers a stored copy keeps, or `undefined` when the response is not
 *  one to keep: it sets a cookie, is already encoded, or varies on anything
 *  but `Accept-Encoding`. `headers` are the response's, lower-cased. */
export function storableHeaders(
  headers: Record<string, unknown>,
): Record<string, string> | undefined {
  if (headers["set-cookie"] || headers["content-encoding"]) return;
  if (headers["content-range"] || headers["www-authenticate"]) return;
  const vary = String(headers.vary ?? "")
    .toLowerCase()
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  if (vary.some((v) => v !== "accept-encoding")) return;
  const kept: Record<string, string> = {};
  for (const name of KEPT_HEADERS) {
    const value = headers[name];
    if (value !== undefined) kept[name] = String(value);
  }
  return kept;
}

const tag = (body: Buffer, suffix = "") =>
  `"${createHash("sha1").update(body).digest("base64url").slice(0, 22)}${suffix}"`;

/** Builds a stored copy of a `200` body, compressing it once. `startedAt` is
 *  when the request began: the copy lives from then, never from when it was
 *  finished, so a page that began before midnight cannot outlive it. */
export async function buildCachedResponse(input: {
  path: string;
  startedAt: number;
  headers: Record<string, string>;
  body: Buffer;
}): Promise<CachedResponse | undefined> {
  const { body, headers } = input;
  if (body.length === 0 || body.length > RESPONSE_CACHE_MAX_ENTRY_BYTES) return;
  const base = tag(body);
  const variants: Variant[] = [{ body, etag: base }];
  if (
    body.length >= RESPONSE_CACHE_MIN_COMPRESS_BYTES &&
    COMPRESSIBLE.test(headers["content-type"] ?? "")
  ) {
    const [br, gzipped] = await Promise.all([
      brotli(body, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: 9,
          [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
        },
      }),
      gz(body, { level: 9 }),
    ]);
    if (br.length < body.length)
      variants.push({ encoding: "br", body: br, etag: tag(body, "-br") });
    if (gzipped.length < body.length)
      variants.push({
        encoding: "gzip",
        body: gzipped,
        etag: tag(body, "-gzip"),
      });
  }
  return {
    expiresAt: input.startedAt + dayCacheMs(input.startedAt, input.path),
    headers,
    variants,
    bytes: variants.reduce((n, v) => n + v.body.length, 0),
  };
}

/** A least-recently-used map of stored copies, bounded in count and bytes. */
export function createResponseCache(
  maxEntries: number = RESPONSE_CACHE_MAX_ENTRIES,
  maxBytes: number = RESPONSE_CACHE_MAX_BYTES,
) {
  const entries = new Map<string, CachedResponse>();
  let bytes = 0;

  const drop = (key: string) => {
    const old = entries.get(key);
    if (!old) return;
    bytes -= old.bytes;
    entries.delete(key);
  };

  return {
    get(key: string, now: number): CachedResponse | undefined {
      const entry = entries.get(key);
      if (!entry) return;
      if (now >= entry.expiresAt) {
        drop(key);
        return;
      }
      // Most recently used goes last; the first key is the next to go.
      entries.delete(key);
      entries.set(key, entry);
      return entry;
    },
    set(key: string, entry: CachedResponse, now: number): void {
      if (entry.bytes > maxBytes || now >= entry.expiresAt) return;
      drop(key);
      entries.set(key, entry);
      bytes += entry.bytes;
      if (entries.size > maxEntries || bytes > maxBytes) {
        // Expired copies go before live ones are pushed out.
        for (const [k, e] of entries) if (now >= e.expiresAt) drop(k);
      }
      while (entries.size > maxEntries || bytes > maxBytes) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        drop(oldest);
      }
    },
    clear(): void {
      entries.clear();
      bytes = 0;
    },
    get size(): number {
      return entries.size;
    },
    get bytes(): number {
      return bytes;
    },
  };
}

export type ResponseCache = ReturnType<typeof createResponseCache>;

const etagMatches = (header: string | undefined, etag: string): boolean =>
  Boolean(header) &&
  header!
    .split(",")
    .map((t) => t.trim().replace(/^W\//, ""))
    .some((t) => t === "*" || t === etag);

/** The answer for a request from a stored copy: the encoding it accepts, with
 *  the lifetime recomputed at `now` (the copy's `s-maxage` is what is left,
 *  never what it was when stored), or a `304` when its validator still matches.
 *  `startedAt` is when the request began, for the copy it has just made. */
export function serveCached(
  entry: CachedResponse,
  req: CacheRequest,
  now: number,
  startedAt: number = now,
): CacheHit {
  const variant =
    acceptedEncodings(req.acceptEncoding)
      .map((e) => entry.variants.find((v) => v.encoding === e))
      .find(Boolean) ?? entry.variants[0]!;
  const headers: Record<string, string> = {
    ...entry.headers,
    "cache-control": dayCacheControl(now, req.path, startedAt),
    "cdn-cache-control": dayCdnCacheControl(now, req.path, startedAt),
    vary: "Accept-Encoding",
    etag: variant.etag,
    "x-cache": "hit",
  };
  if (etagMatches(req.ifNoneMatch, variant.etag))
    return { status: 304, headers, body: null };
  if (variant.encoding) headers["content-encoding"] = variant.encoding;
  return { status: 200, headers, body: variant.body };
}
