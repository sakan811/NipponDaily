import { describe, it, expect, vi, beforeEach } from "vitest";
import { PAST_DAY_CACHE_DAYS } from "~~/shared/endpoints";
import {
  dayCacheControl,
  dayCacheSeconds,
  dayCdnCacheControl,
  isDayCacheable,
} from "~/server/utils/day-cache";

const utc = (iso: string) => Date.parse(iso);

describe("dayCacheSeconds", () => {
  it("counts down to 15:00 UTC, which is midnight in Japan", () => {
    expect(dayCacheSeconds(utc("2026-10-05T12:00:00Z"))).toBe(3 * 3600);
    expect(dayCacheSeconds(utc("2026-10-05T14:59:59Z"))).toBe(1);
    expect(dayCacheSeconds(utc("2026-10-05T15:00:00Z"))).toBe(86400);
  });

  it("never reaches 0", () => {
    expect(dayCacheSeconds(utc("2026-10-05T14:59:59.900Z"))).toBe(1);
  });

  it("follows the Japanese day across a UTC month and year end", () => {
    expect(dayCacheSeconds(utc("2026-12-31T20:00:00Z"))).toBe(19 * 3600);
  });
});

describe("dayCacheControl", () => {
  it("lets a shared cache keep the answer until midnight and no longer", () => {
    expect(dayCacheControl(utc("2026-10-05T12:00:00Z"))).toBe(
      "public, max-age=0, s-maxage=10800",
    );
  });

  it("keeps a day that has passed for days, not until midnight", () => {
    const now = utc("2026-10-05T12:00:00Z");
    for (const path of [
      "/words/2026-10-04",
      "/api/daily-word?date=2020-01-01",
      "/api/related?date=2020-01-01",
    ])
      expect(dayCacheControl(now, path), path).toBe(
        `public, max-age=0, s-maxage=${PAST_DAY_CACHE_DAYS * 86400}`,
      );
  });

  it("still ends today's page and the no-date answer at midnight", () => {
    const now = utc("2026-10-05T12:00:00Z");
    for (const path of [
      "/words/2026-10-05",
      "/api/daily-word?date=2026-10-05",
      "/api/daily-word",
      "/explore",
      "/kanji/%E6%97%A5",
    ])
      expect(dayCacheControl(now, path), path).toBe(
        "public, max-age=0, s-maxage=10800",
      );
  });

  it("counts the day in Japan, not UTC", () => {
    // 16:00 UTC on the 5th is already the 6th in Japan.
    expect(
      dayCacheControl(utc("2026-10-05T16:00:00Z"), "/words/2026-10-05"),
    ).toBe(`public, max-age=0, s-maxage=${PAST_DAY_CACHE_DAYS * 86400}`);
  });

  it("gives an answer that crossed midnight a second, not the new day", () => {
    const before = utc("2026-10-05T14:59:59.900Z");
    const after = utc("2026-10-05T15:00:00.100Z");
    expect(dayCacheControl(after, "/", before)).toBe(
      "public, max-age=0, s-maxage=1",
    );
    expect(dayCdnCacheControl(after, "/", before)).toBe("max-age=1");
  });

  it("never serves stale, which would show yesterday's word after midnight", () => {
    expect(dayCacheControl()).not.toContain("stale-while-revalidate");
  });
});

describe("dayCdnCacheControl", () => {
  it("is the same number of seconds as s-maxage", () => {
    const now = utc("2026-10-05T12:00:00Z");
    for (const path of ["/api/daily-word", "/words/2026-10-01"]) {
      expect(dayCdnCacheControl(now, path)).toBe(
        `max-age=${dayCacheSeconds(now, path)}`,
      );
      expect(dayCacheControl(now, path)).toContain(
        `s-maxage=${dayCacheSeconds(now, path)}`,
      );
    }
  });
});

describe("isDayCacheable", () => {
  it("covers pages, the API, the sitemap and robots.txt", () => {
    for (const path of [
      "/",
      "/explore",
      "/words/2026-10-01",
      "/parts/%E6%97%A5",
      "/docs/architecture",
      "/api/daily-word",
      "/api/explore",
      "/sitemap.xml",
      "/robots.txt",
    ])
      expect(isDayCacheable(path), path).toBe(true);
  });

  it("leaves out what is not ours", () => {
    for (const path of [
      "/_nuxt/entry.abc123.js",
      "/favicon-light.ico",
      "/light/site.webmanifest",
      "/music/spring.mp3",
      "/api/review",
      "/api/review/practice",
      "/api/review/progress",
    ])
      expect(isDayCacheable(path), path).toBe(false);
  });
});

describe("the day-cache Nitro plugin", () => {
  type Hook = (event: unknown) => void;
  const headers = new Map<string, string>();

  const run = async (
    event: {
      method: string;
      path: string;
      node: { res: { statusCode: number } };
      context?: Record<string, unknown>;
    },
    sentAt?: string,
  ) => {
    const hooks: Record<string, Hook> = {};
    (global as any).defineNitroPlugin = (fn: (app: unknown) => void) => fn;
    (global as any).getResponseHeader = (_e: unknown, name: string) =>
      headers.get(name);
    (global as any).setResponseHeader = (
      _e: unknown,
      name: string,
      v: string,
    ) => headers.set(name, v);
    const plugin = (await import("~/server/plugins/day-cache")).default as (
      app: unknown,
    ) => void;
    plugin({ hooks: { hook: (name: string, fn: Hook) => (hooks[name] = fn) } });
    hooks.request!(event);
    if (sentAt) vi.setSystemTime(new Date(sentAt));
    hooks.beforeResponse!(event);
  };

  const ok = (path: string, method = "GET", statusCode = 200) => ({
    method,
    path,
    node: { res: { statusCode } },
    context: {},
  });

  beforeEach(() => {
    headers.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-05T12:00:00Z"));
  });

  it("marks a successful GET until midnight in Japan", async () => {
    await run(ok("/api/daily-word"));
    expect(headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=10800",
    );
  });

  it("keeps a past day's page for days", async () => {
    await run(ok("/words/2026-10-01"));
    expect(headers.get("cache-control")).toBe(
      `public, max-age=0, s-maxage=${PAST_DAY_CACHE_DAYS * 86400}`,
    );
  });

  it("keeps a past day with no word only until midnight, since one may be added", async () => {
    await run(ok("/words/1999-01-01", "GET", 404));
    expect(headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=10800",
    );
    expect(headers.get("cdn-cache-control")).toBe("max-age=10800");
  });

  it("does not keep yesterday's page through the day it was sent in", async () => {
    vi.setSystemTime(new Date("2026-10-05T14:59:59.900Z"));
    await run(ok("/"), "2026-10-05T15:00:00.100Z");
    expect(headers.get("cache-control")).toBe("public, max-age=0, s-maxage=1");
  });

  it("gives a CDN in front of the host the same lifetime", async () => {
    await run(ok("/api/daily-word"));
    expect(headers.get("cdn-cache-control")).toBe("max-age=10800");
    headers.clear();
    await run(ok("/words/2026-10-01"));
    expect(headers.get("cdn-cache-control")).toBe(
      `max-age=${PAST_DAY_CACHE_DAYS * 86400}`,
    );
  });

  it("never marks an API error or a server error, so they are not kept", async () => {
    await run(ok("/api/daily-word", "GET", 400));
    await run(ok("/api/explore", "GET", 404));
    await run(ok("/api/explore", "GET", 500));
    await run(ok("/words/2020-01-01", "GET", 500));
    expect(headers.size).toBe(0);
  });

  it("lets a CDN keep a 404 page until midnight, but not the response cache", async () => {
    const event = ok("/words/2099-01-01", "GET", 404);
    await run(event);
    expect(headers.get("cache-control")).toMatch(/s-maxage=\d+/);
    expect(event.context.dayCacheMarked).toBeUndefined();
  });

  it("keeps a made-up file's 404 too, but no missing asset, API path or review", async () => {
    await run(ok("/wp-login.php", "GET", 404));
    expect(headers.get("cdn-cache-control")).toBe("max-age=10800");
    headers.clear();
    for (const path of ["/_nuxt/gone.js", "/api/x.json", "/api/review/x.php"])
      await run(ok(path, "GET", 404));
    expect(headers.size).toBe(0);
  });

  it("leaves other methods and uncacheable paths alone", async () => {
    await run(ok("/api/explore", "POST"));
    await run(ok("/favicon-light.ico"));
    expect(headers.size).toBe(0);
  });

  it("keeps a cache-control a route already set", async () => {
    headers.set("cache-control", "public, s-maxage=60");
    await run(ok("/api/explore"));
    expect(headers.get("cache-control")).toBe("public, s-maxage=60");
    expect(headers.has("cdn-cache-control")).toBe(false);
  });
});
