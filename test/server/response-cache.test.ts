import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { describe, it, expect } from "vitest";
import { PAST_DAY_CACHE_DAYS } from "~~/shared/endpoints";
import { RESPONSE_CACHE_MIN_COMPRESS_BYTES } from "~~/shared/limits";
import { DAY_MS } from "~~/shared/jst";
import { dayCacheMs } from "~/server/utils/day-cache";
import {
  acceptedEncodings,
  buildCachedResponse,
  createResponseCache,
  responseCacheKey,
  serveCached,
  storableHeaders,
} from "~/server/utils/response-cache";

const utc = (iso: string) => Date.parse(iso);
const html = "<p>今日の言葉</p>".repeat(400);
const headers = { "content-type": "text/html;charset=utf-8" };

const store = (path: string, startedAt: number, body: string = html) =>
  buildCachedResponse({
    path,
    startedAt,
    headers,
    body: Buffer.from(body),
  });

describe("responseCacheKey", () => {
  it("shares one key between spellings of a query", () => {
    expect(responseCacheKey({ path: "/api/explore?b=2&a=1" })).toBe(
      responseCacheKey({ path: "/api/explore?a=1&b=2" }),
    );
  });

  it("keeps the whole query, a second question mark too", () => {
    const key = (path: string) => responseCacheKey({ path });
    expect(key("/api/explore?q=water?")).not.toBe(key("/api/explore?q=water"));
    expect(key("/explore?q=water?&level=N5")).not.toBe(
      key("/explore?q=water?"),
    );
  });

  it("keeps hosts apart, since pages carry absolute URLs", () => {
    expect(responseCacheKey({ path: "/", host: "a.example" })).not.toBe(
      responseCacheKey({ path: "/", host: "b.example" }),
    );
    expect(
      responseCacheKey({ path: "/", host: "a", forwardedProto: "https" }),
    ).not.toBe(responseCacheKey({ path: "/", host: "a" }));
  });

  it("refuses a key that is absurdly long", () => {
    expect(responseCacheKey({ path: `/?q=${"x".repeat(3000)}` })).toBe(
      undefined,
    );
  });
});

describe("acceptedEncodings", () => {
  it("lists brotli before gzip, and honours q=0", () => {
    expect(acceptedEncodings("gzip, deflate, br")).toEqual(["br", "gzip"]);
    expect(acceptedEncodings("br;q=0, gzip")).toEqual(["gzip"]);
    expect(acceptedEncodings("*")).toEqual(["br", "gzip"]);
    expect(acceptedEncodings("identity")).toEqual([]);
    expect(acceptedEncodings(undefined)).toEqual([]);
  });
});

describe("storableHeaders", () => {
  it("keeps the content type and nothing that varies", () => {
    expect(
      storableHeaders({ "content-type": "text/html", "x-powered-by": "Nuxt" }),
    ).toEqual({ "content-type": "text/html" });
  });

  it("refuses a cookie, an encoding of its own, or any other Vary", () => {
    expect(storableHeaders({ "set-cookie": "a=b" })).toBeUndefined();
    expect(storableHeaders({ "content-encoding": "gzip" })).toBeUndefined();
    expect(storableHeaders({ vary: "Cookie" })).toBeUndefined();
    expect(storableHeaders({ vary: "Accept-Encoding" })).toBeDefined();
  });
});

describe("a stored copy", () => {
  it("is compressed once, and a hit serves the encoding that was asked for", async () => {
    const now = utc("2026-10-05T03:00:00Z");
    const entry = (await store("/explore", now))!;
    const path = "/explore";

    const br = serveCached(entry, { path, acceptEncoding: "br, gzip" }, now);
    expect(br.headers["content-encoding"]).toBe("br");
    expect(brotliDecompressSync(br.body!).toString()).toBe(html);

    const gz = serveCached(entry, { path, acceptEncoding: "gzip" }, now);
    expect(gz.headers["content-encoding"]).toBe("gzip");
    expect(gunzipSync(gz.body!).toString()).toBe(html);

    const plain = serveCached(entry, { path }, now);
    expect(plain.headers["content-encoding"]).toBeUndefined();
    expect(plain.body!.toString()).toBe(html);
    for (const hit of [br, gz, plain])
      expect(hit.headers.vary).toBe("Accept-Encoding");
    expect(br.body!.length).toBeLessThan(plain.body!.length);
  });

  it("is not compressed when it is tiny", async () => {
    const entry = (await store(
      "/",
      0,
      "x".repeat(RESPONSE_CACHE_MIN_COMPRESS_BYTES - 1),
    ))!;
    expect(entry.variants).toHaveLength(1);
  });

  it("is not kept when it is empty", async () => {
    expect(await store("/", 0, "")).toBeUndefined();
  });

  it("answers 304 when the validator matches, per encoding", async () => {
    const now = utc("2026-10-05T03:00:00Z");
    const entry = (await store("/explore", now))!;
    const first = serveCached(
      entry,
      { path: "/explore", acceptEncoding: "br" },
      now,
    );
    const again = serveCached(
      entry,
      {
        path: "/explore",
        acceptEncoding: "br",
        ifNoneMatch: first.headers.etag,
      },
      now,
    );
    expect(again.status).toBe(304);
    expect(again.body).toBeNull();
    expect(again.headers["cache-control"]).toContain("s-maxage=");
  });

  it("carries the seconds left, not the seconds it had when stored", async () => {
    const stored = utc("2026-10-05T03:00:00Z");
    const entry = (await store("/", stored))!;
    const later = stored + 3600_000;
    expect(
      serveCached(entry, { path: "/" }, stored).headers["cache-control"],
    ).toBe("public, max-age=0, s-maxage=43200");
    expect(
      serveCached(entry, { path: "/" }, later).headers["cache-control"],
    ).toBe("public, max-age=0, s-maxage=39600");
  });
});

describe("the cache across midnight in Japan", () => {
  // 15:00 UTC is 00:00 in Japan.
  const before = utc("2026-10-05T14:59:59.000Z");
  const midnight = utc("2026-10-05T15:00:00.000Z");

  it("serves today's front page until the instant the day turns, and not after", async () => {
    const cache = createResponseCache();
    cache.set("/", (await store("/", before - 3600_000))!, before - 3600_000);
    expect(cache.get("/", before)).toBeDefined();
    expect(cache.get("/", midnight - 1)).toBeDefined();
    expect(cache.get("/", midnight)).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it("never serves a page begun before midnight and stored after it", async () => {
    const cache = createResponseCache();
    const entry = (await store("/", before))!;
    expect(entry.expiresAt).toBe(midnight);
    cache.set("/", entry, midnight + 5000);
    expect(cache.get("/", midnight + 5000)).toBeUndefined();
  });

  it("expires at the same instant the header's lifetime ends", async () => {
    const entry = (await store("/api/daily-word", before))!;
    expect(entry.expiresAt - before).toBe(
      dayCacheMs(before, "/api/daily-word"),
    );
    expect(dayCacheMs(before, "/api/daily-word")).toBe(1000);
  });

  it("keeps a past day's page for its longer life, across midnight", async () => {
    const cache = createResponseCache();
    const path = "/words/2026-10-01";
    const entry = (await store(path, before))!;
    expect(entry.expiresAt - before).toBe(PAST_DAY_CACHE_DAYS * DAY_MS);
    cache.set(path, entry, before);
    expect(cache.get(path, midnight + DAY_MS)).toBeDefined();
    expect(
      cache.get(path, before + PAST_DAY_CACHE_DAYS * DAY_MS),
    ).toBeUndefined();
  });

  it("treats the day that is today as today, even though it is named in the path", async () => {
    const path = "/words/2026-10-05";
    const entry = (await store(path, before))!;
    expect(entry.expiresAt).toBe(midnight);
  });
});

describe("the bound", () => {
  const entry = (expiresAt: number, size = 10) => ({
    expiresAt,
    headers,
    variants: [{ body: Buffer.alloc(size), etag: '"x"' }],
    bytes: size,
  });

  it("drops the least recently used past the entry limit", () => {
    const cache = createResponseCache(2, 1_000);
    cache.set("a", entry(100), 0);
    cache.set("b", entry(100), 0);
    cache.get("a", 1); // a is now the newer
    cache.set("c", entry(100), 2);
    expect(cache.get("b", 3)).toBeUndefined();
    expect(cache.get("a", 3)).toBeDefined();
    expect(cache.get("c", 3)).toBeDefined();
  });

  it("drops the least recently used past the byte budget", () => {
    const cache = createResponseCache(100, 25);
    cache.set("a", entry(100, 10), 0);
    cache.set("b", entry(100, 10), 0);
    cache.set("c", entry(100, 10), 0);
    expect(cache.size).toBe(2);
    expect(cache.bytes).toBe(20);
    expect(cache.get("a", 1)).toBeUndefined();
  });

  it("does not keep one entry larger than the whole budget", () => {
    const cache = createResponseCache(100, 25);
    cache.set("big", entry(100, 30), 0);
    expect(cache.size).toBe(0);
  });

  it("replaces a key without counting it twice", () => {
    const cache = createResponseCache(100, 1_000);
    cache.set("a", entry(100, 10), 0);
    cache.set("a", entry(100, 15), 0);
    expect(cache.bytes).toBe(15);
    expect(cache.size).toBe(1);
  });

  it("drops expired copies before live ones", () => {
    const cache = createResponseCache(2, 1_000);
    cache.set("old", entry(5), 0);
    cache.set("live", entry(100), 0);
    cache.set("new", entry(100), 10);
    expect(cache.get("live", 11)).toBeDefined();
    expect(cache.get("new", 11)).toBeDefined();
  });
});
