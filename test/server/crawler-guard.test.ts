import { describe, expect, it } from "vitest";
import { onServerlessHost } from "~~/shared/host";
import {
  EXPLORE_QUERY_KEYS,
  filtersFromQuery,
  PAGE_QUERY_KEYS,
} from "~~/shared/explore-query";
import { PROGRESS_VIEWS } from "~~/shared/nav";
import { SCRAPER_AGENTS, robotsTxt } from "~~/shared/sitemap";
import { cleanPagePath, isScraper } from "../../server/utils/page-query";

describe("cleanPagePath", () => {
  it("leaves a page with no query, or only known parameters, alone", () => {
    expect(cleanPagePath("/explore")).toBeUndefined();
    expect(cleanPagePath("/explore?level=N5&process=rendaku")).toBeUndefined();
    expect(cleanPagePath("/kanji?by=grade&q=a")).toBeUndefined();
    expect(cleanPagePath("/learn?set=2&level=N5")).toBeUndefined();
    expect(cleanPagePath("/learn?view=kana&script=katakana")).toBeUndefined();
    expect(cleanPagePath("/learn?view=kanji&grade=8")).toBeUndefined();
    // Every progress view survives a reload.
    for (const { to } of PROGRESS_VIEWS)
      expect(cleanPagePath(to)).toBeUndefined();
    expect(cleanPagePath("/og.png?date=2026-12-01")).toBeUndefined();
  });

  it("drops parameters no page reads and keeps the rest in order", () => {
    expect(cleanPagePath("/explore?x=1")).toBe("/explore");
    expect(cleanPagePath("/explore?x=1&level=N5&y=2")).toBe(
      "/explore?level=N5",
    );
    expect(cleanPagePath("/?utm_source=a&utm_source=b")).toBe("/");
  });

  it("drops a parameter on a page that does not read it", () => {
    expect(cleanPagePath("/?q=1")).toBe("/");
    expect(cleanPagePath("/docs/api?pos=x")).toBe("/docs/api");
    expect(cleanPagePath("/og.png?x=1&date=2026-12-01")).toBe(
      "/og.png?date=2026-12-01",
    );
    expect(cleanPagePath("/sitemap.xml?n=5")).toBe("/sitemap.xml");
  });

  it("sends a trailing slash to the path without one", () => {
    expect(cleanPagePath("/explore/")).toBe("/explore");
    expect(cleanPagePath("/words/2020-01-01/?level=N5")).toBe(
      "/words/2020-01-01",
    );
    expect(cleanPagePath("/")).toBeUndefined();
  });

  it("answers an address a header can hold, whatever the path is written in", () => {
    expect(cleanPagePath("/kanji/日?fbclid=x")).toBe("/kanji/%E6%97%A5");
    expect(cleanPagePath("/parts/日/")).toBe("/parts/%E6%97%A5");
    expect(cleanPagePath("/a#b?x=1")).toBe("/a%23b");
  });

  it("never points the redirect at another host", () => {
    expect(cleanPagePath("//evil.example/?x=1")).toBeUndefined();
    expect(cleanPagePath("/\\evil.example/?x=1")).toBeUndefined();
    expect(cleanPagePath("evil.example/?x=1")).toBeUndefined();
    // A browser drops a raw tab or line break, which leaves `//evil.example`.
    for (const gap of ["\t", "\n", "\r"]) {
      const to = cleanPagePath(`/${gap}/evil.example/`)!;
      expect(new URL(to, "https://site.example").host).toBe("site.example");
    }
  });

  it("knows every filter the Explore page reads", () => {
    const returned = Object.keys(
      filtersFromQuery({
        q: "water",
        level: "N5",
        stratum: "native",
        process: "rendaku",
        pos: "noun",
        frequency: "common",
        pitch: "heiban",
        part: "水",
        match: "all",
        sort: "az",
      }),
    );
    for (const key of returned) expect(EXPLORE_QUERY_KEYS).toContain(key);
    expect(PAGE_QUERY_KEYS["/explore"]).toEqual(EXPLORE_QUERY_KEYS);
  });
});

describe("isScraper", () => {
  it("matches a listed agent anywhere in the user agent, in any case", () => {
    expect(
      isScraper("Mozilla/5.0 (compatible; GPTBot/1.2)", SCRAPER_AGENTS),
    ).toBe(true);
    expect(isScraper("mj12bot/v1.4", SCRAPER_AGENTS)).toBe(true);
  });

  it("lets readers, search engines and a missing header through", () => {
    expect(isScraper("Mozilla/5.0 Firefox/130.0", SCRAPER_AGENTS)).toBe(false);
    expect(isScraper("Googlebot/2.1", SCRAPER_AGENTS)).toBe(false);
    expect(isScraper(undefined, SCRAPER_AGENTS)).toBe(false);
  });
});

describe("robots.txt for everyone else", () => {
  it("keeps crawlers off query strings but leaves the share image open", () => {
    const robots = robotsTxt("https://example.test");
    expect(robots).toContain("Disallow: /*?\nAllow: /og.png");
  });
});

describe("onServerlessHost", () => {
  it("is on for a host's own variable or SERVERLESS=1, and off for =0", () => {
    expect(onServerlessHost({})).toBe(false);
    expect(onServerlessHost({ VERCEL: "1" })).toBe(true);
    expect(onServerlessHost({ WORKERS_CI: "1" })).toBe(true);
    expect(onServerlessHost({ SERVERLESS: "1" })).toBe(true);
    expect(onServerlessHost({ VERCEL: "1", SERVERLESS: "0" })).toBe(false);
  });
});
