import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROOT, read, walk } from "../helpers/repo";
import { roles } from "../../.claude/look.mjs";

/**
 * Holds the app to the principles of the Core theme chapter. `HELD_BY` says
 * what holds each one; the cases below it guard the two that no other test
 * sees, "No tracking" and "Nothing leaves the app". Each scans the code that ships
 * and fails with the file, so a new feature that breaks a principle is caught
 * in the change that adds it, not found in a review.
 */

const SHIPPED = [
  ...walk("app", [".vue", ".ts", ".css"]),
  ...walk("server", [".ts"]),
  ...walk("shared", [".ts"]),
  "nuxt.config.ts",
];
/** The server and the browser both run these. */
const SERVER = walk("server", [".ts"]);
const APP = walk("app", [".vue", ".ts"]);

/** Text with every `open … close` span removed (an unterminated opener stays). */
const dropSpans = (text: string, open: string, close: string) => {
  let out = "";
  let at = 0;
  for (;;) {
    const start = text.indexOf(open, at);
    const end = start < 0 ? -1 : text.indexOf(close, start + open.length);
    if (end < 0) return out + text.slice(at);
    out += text.slice(at, start);
    at = end + close.length;
  }
};

/** A file's code: comments dropped, since prose may name what code must not do. */
const code = (file: string) => {
  // Repeat until stable so a comment opener rebuilt by a removal (`<!<!---->--`)
  // is stripped too.
  let text = read(file);
  for (let prev = ""; prev !== text;) {
    prev = text;
    text = dropSpans(text, "<!--", "-->")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
  }
  return text;
};

const offenders = (files: string[], pattern: RegExp) =>
  files.filter((f) => pattern.test(code(f)));

/**
 * What holds each principle: the tests that fail when it is broken and, where
 * a machine cannot tell, the reviewer (a file of `.claude/roles/`) that judges
 * it. A principle joins the chapter and this list in the same change.
 */
const HELD_BY: Record<string, { tests: string[]; reviewer?: string }> = {
  "Fits whenever you study.": {
    tests: ["server/shared-review", "server/shared-streak"],
    reviewer: "theme",
  },
  "The page is never empty.": {
    tests: ["server/api/daily-word", "unit/pages/index"],
  },
  "Only what has arrived.": {
    tests: [
      "unit/no-future-leak",
      "server/server-only-modules",
      "server/api/daily-word",
      "server/api/hostile-input",
    ],
  },
  "Words, not grammar.": { tests: [], reviewer: "theme" },
  "The words are the theme.": {
    tests: [
      "server/theme-tokens",
      "unit/contrast",
      "unit/useSiteTheme",
      "unit/season-boot",
      "e2e/seasons",
    ],
    reviewer: "visual",
  },
  "Motion is a flourish, never content.": {
    tests: ["unit/error-page", "unit/bgm-scene", "e2e/seasons"],
    reviewer: "ux",
  },
  "Fits every device.": { tests: ["e2e/pages"], reviewer: "viewport" },
  "The vocabulary is the JLPT lists, on purpose.": {
    tests: ["content/words", "content/vocabulary"],
  },
  "An entry shows what its sources hold.": {
    tests: ["unit/WordEntryView"],
  },
  "Generated, never hand-edited.": {
    tests: ["content/word-generation", "server/agent-guard"],
  },
  "A wrong reading, meaning or origin is a bug.": {
    tests: ["content/words", "content/reading-attested", "content/pitch"],
  },
  "AI never supplies word data.": {
    tests: ["content/word-generation", "content/words"],
    reviewer: "data",
  },
  "Cite what you show.": {
    tests: ["unit/WordEntryView", "unit/kana-credits", "server/docs-sync"],
    reviewer: "theme",
  },
  "Derive, don't claim.": {
    tests: ["server/shared-patterns", "server/shared-parts"],
    reviewer: "theme",
  },
  "Only your answers are kept.": {
    tests: ["server/api/review", "server/principles"],
  },
  "No tracking.": { tests: ["server/principles"] },
  "Nothing leaves the app.": { tests: ["server/principles"] },
};

describe("the principles of the Core theme chapter", () => {
  const page = read("app/pages/docs/core-theme.vue");
  const stated = [
    ...page
      .slice(page.indexOf('data-testid="principles"'))
      .matchAll(/<li>\s*<strong>([^<]+)<\/strong>/g),
  ].map((m) => m[1]!.replace(/\s+/g, " "));

  it("are each held by something, and nothing holds one that is gone", () => {
    expect(stated.length).toBeGreaterThan(10);
    expect(Object.keys(HELD_BY)).toEqual(stated);
  });

  it.each(Object.entries(HELD_BY))("%s names real guards", (_, held) => {
    expect(held.tests.length || held.reviewer).toBeTruthy();
    for (const test of held.tests) {
      const file = test.startsWith("e2e/")
        ? `${test}.spec.ts`
        : `test/${test}.test.ts`;
      expect(existsSync(`${ROOT}${file}`), file).toBe(true);
    }
    if (held.reviewer) expect(roles()).toContain(held.reviewer);
  });
});

describe("Nothing leaves the app", () => {
  it("loads and links nothing from another origin", () => {
    // The data sources are linked from shared/sources.ts as citations; an SVG
    // namespace or the local address is not a request.
    const allowed = /^https?:\/\/(?:www\.w3\.org|www\.sitemaps\.org|localhost)/;
    const external = SHIPPED.filter((f) => f !== "shared/sources.ts").flatMap(
      (f) =>
        [...code(f).matchAll(/https?:\/\/[^\s"'`)]+/g)]
          .map((m) => m[0])
          .filter((url) => !allowed.test(url))
          .map((url) => `${f}: ${url}`),
    );
    expect(external).toEqual([]);
  });

  it("has no third-party script, frame, embed or stylesheet", () => {
    expect(
      offenders(
        [...APP, "nuxt.config.ts"],
        /<(?:iframe|embed|object)\b|<script[^>]+\bsrc=|rel=["']stylesheet["']|@import\s+url\(/,
      ),
    ).toEqual([]);
  });

  it("offers no download or export", () => {
    expect(
      offenders(
        APP,
        /<a\b[^>]*\bdownload\b|createObjectURL|new Blob\(|showSaveFilePicker/,
      ),
    ).toEqual([]);
  });

  it("sends nothing out of the app: no beacon, socket, analytics or form post", () => {
    expect(
      offenders(
        [...APP, ...SERVER],
        /sendBeacon|new (?:WebSocket|EventSource)\b|gtag\(|dataLayer|plausible|<form\b[^>]*\b(?:action|method)=/i,
      ),
    ).toEqual([]);
  });

  it("fetches only the app's own paths", () => {
    expect(
      offenders([...APP, ...SERVER], /\b\$?fetch\(\s*[`"']https?:/),
    ).toEqual([]);
  });

  it("reaches another service only for the owner's reviews", () => {
    expect(
      offenders(SERVER, /(?<![$.\w])fetch\(|createRemoteJWKSet\(/),
    ).toEqual([
      "server/utils/review-access.ts",
      "server/utils/review-store.ts",
    ]);
  });

  it("writes nothing on the server outside its own process", () => {
    expect(
      offenders(
        SERVER,
        /\b(?:writeFile|appendFile|createWriteStream|mkdir)(?:Sync)?\b|\bsetItem(?:Raw)?\(|\bsetCookie\(|\buseCookie\(/,
      ),
    ).toEqual([]);
  });
});

describe("No reader data", () => {
  it("sets no cookie and uses no browser storage but localStorage", () => {
    expect(
      offenders(
        [...APP, "nuxt.config.ts", "shared/seasons.ts"],
        /document\.cookie|useCookie|sessionStorage|indexedDB|caches\.open|navigator\.storage/,
      ),
    ).toEqual([]);
  });

  it("reads and writes localStorage only through the named keys", () => {
    // `shared/storage-keys.ts` lists the keys and single-source.test.ts keeps
    // their names out of other files; here no call may pass a literal.
    const literal = /localStorage\.(?:getItem|setItem|removeItem)\(\s*["'`]/;
    expect(
      offenders([...APP, "nuxt.config.ts", "shared/seasons.ts"], literal),
    ).toEqual([]);
  });

  it("never reads the reader's address or headers except to count, cache or refuse listed scrapers", () => {
    // The rate limiter is the one place a client address is read; it holds it
    // in memory for one window, until a later request sweeps it, and writes
    // it nowhere. The response cache reads the headers that pick a copy (the
    // host and the encodings), never an address. The bot guard reads only the
    // User-Agent, to refuse the scrapers listed in `SCRAPER_AGENTS`; it keeps
    // and logs nothing. The security headers read only the scheme
    // (`x-forwarded-proto`, or a TLS socket) to send HSTS on HTTPS alone.
    const readers = SERVER.filter((f) =>
      /getRequestIP|getRequestHeaders?\(|x-forwarded-for|remoteAddress|req\.headers/i.test(
        code(f),
      ),
    );
    // The owner's reviews read the sign-in token and the body's type.
    expect(readers).toEqual([
      "server/middleware/bot-guard.ts",
      "server/middleware/rate-limit.ts",
      "server/middleware/response-cache.ts",
      "server/utils/owner-body.ts",
      "server/utils/review-access.ts",
      "server/utils/security-headers.ts",
    ]);
  });
});

describe("No calendar of words", () => {
  // The app has no calendar and no page of dates (Core theme): a word's date is
  // its address, not something a page tells the reader.
  const pages = APP.filter((f) => !f.startsWith("app/pages/docs/"));

  it("never says when a word was first opened, shown or seen", () => {
    expect(
      offenders(pages, /first\s+(?:opened|shown|showed|appeared|seen)/i),
    ).toEqual([]);
  });

  it("never prints an entry's date or formats one for display", () => {
    expect(
      offenders(pages, /\{\{[^}]*\.date\b[^}]*\}\}|formatLongDate/),
    ).toEqual([]);
  });
});
