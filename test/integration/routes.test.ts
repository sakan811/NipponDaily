import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { afterAll, describe, it, expect } from "vitest";
import { $fetch, fetch, setup } from "@nuxt/test-utils/e2e";
import { buildIsFresh } from "../../scripts/lib/built-server.mjs";
import { DOC_CHAPTERS, docPath } from "~~/shared/docs";
import {
  AUDIO_CACHE_CONTROL,
  PUBLIC_FILE_CACHE_CONTROL,
} from "~~/shared/endpoints";
import {
  KANJI_CARDS_PATH,
  SECTION_PATHS,
  SITE_MAP_SECTIONS,
} from "~~/shared/nav";

/**
 * The one place the whole app runs: Nuxt builds into a throwaway directory,
 * its server starts, and every route is requested over HTTP. Unit tests mock
 * the composables and the router, so a page that breaks only when it is
 * really rendered (a bad import, a server fetch that fails, a route that
 * answers the wrong status) is caught here and nowhere else.
 */

// @nuxt/test-utils names a new build directory on every run and, once the
// build has made it, never removes it, so a fixed one is used and removed here.
// This hook is registered first so it runs last, after the server has stopped.
const buildDir = fileURLToPath(
  new URL("../../.nuxt/integration", import.meta.url),
);
afterAll(() => rm(buildDir, { recursive: true, force: true }));

// `TEST_REUSE_BUILD=1` (pnpm test:fast) starts the build already in `.output`
// when it is newer than every source it came from, and builds as usual when it
// is not. Left off, as in CI and `pnpm test:run`, the test builds the app, so a
// pass still proves the app builds.
const rootDir = fileURLToPath(new URL("../..", import.meta.url));
const reuse = process.env.TEST_REUSE_BUILD === "1" && buildIsFresh();
await setup({
  rootDir,
  buildDir,
  server: true,
  browser: false,
  build: !reuse,
  // The kit's own limit, which Vitest's `hookTimeout` does not raise: a slow CI
  // runner takes minutes to build.
  setupTimeout: 600_000,
  ...(reuse && {
    nuxtConfig: { nitro: { output: { dir: `${rootDir}.output` } } },
  }),
});

const html = (path: string) => $fetch<string>(path, { responseType: "text" });
const status = (path: string) =>
  fetch(path, { redirect: "manual" }).then((r) => r.status);

interface Envelope<T> {
  success: boolean;
  data: T;
}
const api = async <T>(path: string) => (await $fetch<Envelope<T>>(path)).data;

describe("the API prefix", () => {
  it("answers /api and /api/ with the JSON 404, as any path no endpoint owns", async () => {
    for (const path of ["/api", "/api/", "/api/nothing"]) {
      const res = await fetch(path);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("content-type"), path).toContain("json");
    }
  });
});

describe("HEAD", () => {
  it("answers as the GET does, with no body", async () => {
    for (const [path, expected] of [
      ["/", 200],
      ["/api/daily-word", 200],
      ["/sitemap.xml", 200],
      ["/robots.txt", 200],
      ["/api/nothing", 404],
    ] as const) {
      const res = await fetch(path, { method: "HEAD" });
      expect(res.status, path).toBe(expected);
      expect(await res.text(), path).toBe("");
    }
  });
});

describe("pages", () => {
  it("the home page holds today's word in the HTML", async () => {
    const { entry } = await api<{ entry: { term: string; date: string } }>(
      "/api/daily-word",
    );
    const page = await html("/");
    expect(page).toContain(entry.term);
    expect(page).toContain("<h1");
  });

  it("an open day's page holds its word, and links the share image", async () => {
    const { first } = await api<{ first: string }>("/api/catalogue");
    const { entry } = await api<{ entry: { term: string } }>(
      `/api/daily-word?date=${first}`,
    );
    const page = await html(`/words/${first}`);
    expect(page).toContain(entry.term);
    expect(page).toContain(`/og.png?date=${first}`);
  });

  it("Explore, Patterns, Parts, Kanji and Kana answer 200", async () => {
    for (const path of SITE_MAP_SECTIONS.map((s) => s.to)) {
      expect(await status(path), path).toBe(200);
    }
  });

  it("a part page and a kanji page answer 200", async () => {
    const { parts } = await api<{ parts: { text: string }[] }>("/api/parts");
    const { kanji } = await api<{ kanji: { char: string }[] }>("/api/kanji");
    expect(await status(`/parts/${encodeURIComponent(parts[0]!.text)}`)).toBe(
      200,
    );
    expect(await status(`/kanji/${encodeURIComponent(kanji[0]!.char)}`)).toBe(
      200,
    );
  });

  it("every chapter of the book answers 200", async () => {
    expect(await status("/docs")).toBe(200);
    for (const chapter of DOC_CHAPTERS) {
      const path = docPath(chapter.slug);
      expect(await status(path), path).toBe(200);
    }
  });
});

describe("what must not be served", () => {
  it("a day that has not arrived is a 404, as is the day before the first", async () => {
    expect(await status("/words/2999-01-01")).toBe(404);
    expect(await status("/words/2005-05-10")).toBe(404);
  });

  it("the owner's reviews are off unless set up, and never cached", async () => {
    for (const [path, init] of [
      ["/api/review", {}],
      ["/api/review", { method: "POST" }],
      ["/api/review/progress", {}],
      ["/api/review/undo", { method: "POST" }],
      ["/api/review/practice", {}],
      ["/api/review/practice", { method: "POST" }],
    ] as const) {
      const res = await fetch(path, init);
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("cdn-cache-control")).toBeNull();
    }
    const old = await fetch("/review", { redirect: "manual" });
    expect(old.status).toBe(302);
    expect(old.headers.get("location")).toBe("/learn?view=today");
    const kana = await fetch("/kana/cards", { redirect: "manual" });
    expect(kana.headers.get("location")).toBe("/learn?view=kana");
    // Not set up: the plain page is the free cards, with no sign of reviews.
    const learn = await html("/learn");
    expect(learn).not.toContain("learn-view-today");
    expect(learn).not.toContain("progress-button");
    expect(await html("/progress")).toMatch(/noindex/);
  });

  it("the kanji cards answer 200 with a card, and a bad kanji page stays a 404", async () => {
    // The cards ask for no kanji until their index is in.
    const res = await fetch(KANJI_CARDS_PATH);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('data-testid="learn-card"');
    expect(await status("/kanji/x")).toBe(404);
  });

  it("an unknown page is a real 404 and noindex", async () => {
    const res = await fetch("/no-such-page");
    expect(res.status).toBe(404);
    expect(await res.text()).toMatch(/noindex/);
  });

  it("the removed game and lesson routes redirect to the home page", async () => {
    for (const path of ["/game", "/vocab/anything"]) {
      const res = await fetch(path, { redirect: "manual" });
      expect(res.status, path).toBe(302);
      expect(res.headers.get("location"), path).toBe("/");
    }
  });

  it("the old lesson links open the Learn page, which itself stays put", async () => {
    for (const path of ["/learn/anything", "/learn/a/b"]) {
      const res = await fetch(path, { redirect: "manual" });
      expect(res.status, path).toBe(302);
      expect(res.headers.get("location"), path).toBe(SECTION_PATHS.learn);
    }
    expect(await status(SECTION_PATHS.learn)).toBe(200);
  });
});

describe("server routes", () => {
  it("the API refuses a future date", async () => {
    expect(await status("/api/daily-word?date=2999-01-01")).toBe(400);
  });

  it("the share image is a PNG for an open day and a 404 for a future one", async () => {
    const { first } = await api<{ first: string }>("/api/catalogue");
    const ok = await fetch(`/og.png?date=${first}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/png");
    expect(await status("/og.png?date=2999-01-01")).toBe(404);
  });

  it("the sitemap and robots.txt name the site and keep the API out", async () => {
    expect(await html("/sitemap.xml")).toContain("<urlset");
    expect(await html("/robots.txt")).toMatch(/Disallow: \/api\//);
  });

  it("a successful answer is cacheable until midnight and an error is not", async () => {
    const ok = await fetch("/api/catalogue");
    expect(ok.headers.get("cache-control")).toMatch(/s-maxage=\d+/);
    const bad = await fetch("/api/daily-word?date=2999-01-01");
    expect(bad.headers.get("cache-control") ?? "").not.toMatch(/s-maxage/);
  });

  it("a page is rendered once, then served compressed from memory", async () => {
    const asked = { headers: { "accept-encoding": "br" } };
    // A query no other test asked, so this is the request that renders it.
    const first = await fetch("/explore?q=first-render", asked);
    await first.arrayBuffer();
    expect(first.headers.get("vary")).toMatch(/accept-encoding/i);
    // The request that renders it is answered from the stored, compressed copy.
    expect(first.headers.get("x-cache")).toBe("miss");
    expect(first.headers.get("content-encoding")).toBe("br");
    expect(first.headers.get("etag")).toBeTruthy();
    // The copy is stored once its compression has finished.
    let hit = first;
    for (let i = 0; i < 50 && hit.headers.get("x-cache") !== "hit"; i++) {
      await new Promise((r) => setTimeout(r, 100));
      hit = await fetch("/explore?q=first-render", asked);
      await hit.arrayBuffer();
    }
    expect(hit.headers.get("x-cache")).toBe("hit");
    expect(hit.headers.get("content-encoding")).toBe("br");
    expect(hit.headers.get("cache-control")).toMatch(/s-maxage=\d+/);
    // An error is never kept.
    for (let i = 0; i < 2; i++) {
      const bad = await fetch("/api/daily-word?date=2999-01-01");
      expect(bad.status).toBeGreaterThanOrEqual(400);
      expect(bad.headers.get("x-cache")).toBe("miss");
    }
  });

  it("the build's files are served by the Node server with their own caching", async () => {
    const page = await html("/");
    const hashed = /\/_nuxt\/[\w.-]+\.js/.exec(page)?.[0];
    expect(hashed).toBeDefined();
    const asset = await fetch(hashed!, {
      headers: { "accept-encoding": "br" },
    });
    expect(asset.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(asset.headers.get("content-encoding")).toBe("br");
    await asset.body?.cancel();
    const icon = await fetch("/favicon.ico");
    expect(icon.headers.get("cache-control")).toBe(PUBLIC_FILE_CACHE_CONTROL);
    await icon.body?.cancel();
  });

  it("the stylesheets hold no font of their own, which the policy would block", async () => {
    const sheets = (await html("/")).match(/\/_nuxt\/entry\.[\w-]+\.css/g);
    expect(sheets).not.toBeNull();
    for (const path of new Set(sheets)) {
      const css = await $fetch<string>(path, { responseType: "text" });
      expect(css, path).toContain("@font-face");
      expect(css.includes("data:font"), path).toBe(false);
    }
  });

  it("a background track is served with the audio cache rule", async () => {
    const res = await fetch("/audio/summer-bgm.mp3");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(AUDIO_CACHE_CONTROL);
    await res.body?.cancel();
  });
});

describe("response headers", () => {
  const guarded = (res: Response, path: string) => {
    expect(res.headers.get("x-content-type-options"), path).toBe("nosniff");
    // Nitro's own error answers send the stricter `no-referrer`.
    expect(res.headers.get("referrer-policy"), path).toMatch(
      /^(strict-origin-when-cross-origin|no-referrer)$/,
    );
    if (res.ok) {
      expect(res.headers.get("referrer-policy"), path).toBe(
        "strict-origin-when-cross-origin",
      );
    }
    expect(res.headers.get("x-frame-options"), path).toBe("DENY");
    expect(res.headers.get("content-security-policy"), path).toContain(
      "frame-ancestors 'none'",
    );
    expect(res.headers.get("x-powered-by"), path).toBeNull();
  };

  it("every kind of answer carries the security headers", async () => {
    const page = await html("/");
    const hashed = /\/_nuxt\/[\w.-]+\.js/.exec(page)?.[0] ?? "";
    expect(hashed).not.toBe("");
    const paths = [
      "/",
      "/sitemap.xml",
      "/api/catalogue",
      "/api/daily-word?date=2999-01-01",
      "/no-such-page",
      "/favicon.ico",
      "/audio/summer-bgm.mp3",
      "/audio/nonexistent",
      hashed,
    ];
    for (const path of paths) {
      const res = await fetch(path);
      guarded(res, path);
      await res.body?.cancel();
    }
  });

  it("an answer over https carries HSTS, an error's JSON too", async () => {
    const headers = { "x-forwarded-proto": "https" };
    for (const path of ["/kana", "/api/nothing", "/no-such-page"]) {
      const res = await fetch(path, { headers });
      expect(res.headers.get("strict-transport-security"), path).toBeTruthy();
      await res.body?.cancel();
    }
  });

  it("a cached copy carries them on the miss and on the hit", async () => {
    const asked = { headers: { "accept-encoding": "br" } };
    const first = await fetch("/explore?q=headers", asked);
    guarded(first, "miss");
    await first.arrayBuffer();
    let hit = first;
    for (let i = 0; i < 50 && hit.headers.get("x-cache") !== "hit"; i++) {
      await new Promise((r) => setTimeout(r, 100));
      hit = await fetch("/explore?q=headers", asked);
      await hit.arrayBuffer();
    }
    expect(hit.headers.get("x-cache")).toBe("hit");
    guarded(hit, "hit");
  });

  it("a page URL with a trailing slash or an unread parameter is redirected to the clean one", async () => {
    const cases: [string, string][] = [
      ["/explore/", "/explore"],
      ["/explore?x=1&level=N5", "/explore?level=N5"],
      ["/patterns?q=1", "/patterns"],
      ["/sitemap.xml?n=3", "/sitemap.xml"],
      // A shared link, as other sites rewrite it.
      ["/kanji/%E6%97%A5?fbclid=x", "/kanji/%E6%97%A5"],
      ["/parts/%E6%97%A5/", "/parts/%E6%97%A5"],
      // Not another site's address.
      ["/%09/evil.example/", "/%09/evil.example"],
    ];
    for (const [path, to] of cases) {
      const res = await fetch(path, { redirect: "manual" });
      expect(res.status, path).toBe(301);
      expect(res.headers.get("location"), path).toBe(to);
      expect(res.headers.get("x-content-type-options"), path).toBe("nosniff");
      await res.body?.cancel();
    }
    for (const path of ["/explore?level=N5", "/api/explore?x=1"]) {
      const res = await fetch(path, { redirect: "manual" });
      expect(res.status, path).toBe(200);
      await res.body?.cancel();
    }
  });

  it("a scraper robots.txt turns away is refused everywhere but robots.txt", async () => {
    const asked = { headers: { "user-agent": "Mozilla/5.0 GPTBot/1.2" } };
    for (const path of ["/", "/explore", "/api/explore"]) {
      const res = await fetch(path, asked);
      expect(res.status, path).toBe(403);
      expect(res.headers.get("cache-control"), path).toBe("no-store");
      await res.body?.cancel();
    }
    const robots = await fetch("/robots.txt", asked);
    expect(robots.status).toBe(200);
    await robots.body?.cancel();
  });

  it("a missing file under a long-cached path is not cached", async () => {
    for (const path of [
      "/audio/nonexistent",
      "/light/nonexistent.png",
      "/dark/nonexistent.png",
    ]) {
      const res = await fetch(path);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("cache-control") ?? "", path).not.toMatch(
        /public|max-age=\d{3,}/,
      );
    }
  });
});
