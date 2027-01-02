import { describe, expect, it } from "vitest";
import { MAX_CARD_LENGTH } from "~~/shared/limits";
import { NAV_SECTIONS, PROGRESS_PATH } from "~~/shared/nav";
import { STORAGE_KEYS } from "~~/shared/storage-keys";
import { read, walk } from "../helpers/repo";

/**
 * Facts that live in one module must not be typed again beside it. Each case
 * names the module that owns the fact and fails when the same thing is written
 * out in the code that should read it.
 */

/** Source that runs in the app, the server or the build, in the given folders. */
const sources = (dirs: string[], exts = [".ts", ".vue", ".mjs"]) =>
  dirs.flatMap((d) => walk(d, exts));

/** Files (other than `owner`) among `files` whose text matches `pattern`. */
const typedOutside = (files: string[], owner: string[], pattern: RegExp) =>
  files.filter((f) => !owner.includes(f) && pattern.test(read(f)));

describe("one owner per fact", () => {
  const code = [
    ...sources(["app", "server", "shared", "scripts"]),
    "nuxt.config.ts",
  ];

  it("Japan's offset from UTC is written only in shared/jst.ts", () => {
    expect(
      typedOutside(code, ["shared/jst.ts"], /\b9 \* 60 \* 60 \* 1000\b/),
    ).toEqual([]);
  });

  it("the calendar date in Japan is derived only in shared/jst.ts", () => {
    expect(
      typedOutside(
        code,
        ["shared/jst.ts"],
        /\.toISOString\(\)\.slice\(0, 10\)/,
      ),
    ).toEqual([]);
  });

  it.each(Object.entries(STORAGE_KEYS))(
    "the localStorage key %s is quoted only in shared/storage-keys.ts",
    (_name, key) => {
      expect(
        typedOutside(
          [...sources(["app"]), "nuxt.config.ts"],
          ["shared/storage-keys.ts"],
          new RegExp(`["']${key}["']`),
        ),
      ).toEqual([]);
    },
  );

  it("the stroke square is written only in shared/limits.ts", () => {
    expect(
      typedOutside(
        [...sources(["app", "server", "shared", "scripts"]), "nuxt.config.ts"],
        ["shared/limits.ts"],
        /\b109\b/,
      ),
    ).toEqual([]);
  });

  it("the kanji frequency span and the first year are written only in shared/limits.ts", () => {
    const files = sources(["app"]);
    expect(typedOutside(files, [], /\bof 2,500\b/)).toEqual([]);
    expect(typedOutside(files, [], /&copy; 2025\b/)).toEqual([]);
  });

  it("the search length is read from shared/limits.ts, never typed as a maxlength", () => {
    expect(typedOutside(sources(["app"]), [], /\bmaxlength="\d+"/)).toEqual([]);
  });

  it("the client sends any limit that is not the server's default page, so set sizes need not equal it", () => {
    const src = read("app/composables/useExplore.ts");
    expect(src).toMatch(/toValue\(limit\) !== EXPLORE_PAGE_SIZE/);
    expect(src).not.toMatch(/toValue\(limit\) > EXPLORE_PAGE_SIZE/);
  });

  it("the audio cache rule is written only in shared/endpoints.ts", () => {
    expect(
      typedOutside(
        code,
        ["shared/endpoints.ts"],
        /public, max-age=\$\{|AUDIO_CACHE_DAYS\s*\*/,
      ),
    ).toEqual([]);
  });

  it("the sitemap's recent-day count is set only in shared/limits.ts", () => {
    expect(
      typedOutside(code, ["shared/limits.ts"], /SITEMAP_RECENT_DAYS\s*=/),
    ).toEqual([]);
  });

  it("the keyed memo's size is set only in shared/limits.ts", () => {
    expect(
      typedOutside(code, ["shared/limits.ts"], /KEYED_MEMO_MAX_KEYS\s*=/),
    ).toEqual([]);
  });

  it("the progress and review thresholds are set only in shared/limits.ts", () => {
    expect(
      typedOutside(
        code,
        ["shared/limits.ts"],
        /(?:PROGRESS_DAYS|PROGRESS_AHEAD_DAYS|PROGRESS_RECENT_DAYS|PROGRESS_HARD_WORDS|REVIEW_GROWING_DAYS|REVIEW_KNOWN_DAYS|REVIEW_PACE|REVIEW_KANJI_WORDS|CARD_READINGS|REVIEW_RETRY_GAP|REVIEW_SESSION_LIMIT|REVIEW_QUICK_LIMIT|DAILY_GOAL|STREAK_REST_DAYS|ANSWER_POINTS|RANK_POINTS)\s*=/,
      ),
    ).toEqual([]);
  });

  it("the response cache's bounds are set only in shared/limits.ts, and its lifetime is the header's", () => {
    expect(
      typedOutside(code, ["shared/limits.ts"], /RESPONSE_CACHE_MAX_\w+\s*=/),
    ).toEqual([]);
    expect(
      typedOutside(
        code,
        ["shared/endpoints.ts"],
        /PUBLIC_FILE_CACHE_CONTROL\s*=/,
      ),
    ).toEqual([]);
    // The cache asks day-cache.ts how long a copy lives; it never works out a
    // midnight of its own.
    expect(
      typedOutside(
        [
          "server/utils/response-cache.ts",
          "server/middleware/response-cache.ts",
        ],
        [],
        /msUntilJstMidnight|JST_OFFSET_MS|DAY_MS/,
      ),
    ).toEqual([]);
  });

  it("the music's crossfade and loudness are written only in shared/audio.ts", () => {
    expect(
      typedOutside(
        sources(["app", "server", "shared"]),
        ["shared/audio.ts"],
        /CROSSFADE_MS\s*=|-16 LUFS/,
      ),
    ).toEqual([]);
  });

  it("the music volume range is written only in shared/audio.ts", () => {
    expect(
      typedOutside(
        sources(["app", "server", "shared"]),
        ["shared/audio.ts"],
        /Math\.min\(100,\s*Math\.max\(0,/,
      ),
    ).toEqual([]);
  });

  it("route paths are quoted only in shared/routes.ts", () => {
    // The composables, the limiter, the cache rule and robots.txt read ROUTES.
    // Comments may name a route; only code that quotes one is a second copy.
    const quoted =
      /["'`]\/(?:api\/[a-z-]*|og\.png|sitemap\.xml|robots\.txt)["'`?]/;
    const inCode = (f: string) =>
      read(f)
        .split("\n")
        .some(
          (line) => !/^\s*(?:\*|\/\/|\/\*)/.test(line) && quoted.test(line),
        );
    expect(
      [
        ...sources(["app", "server", "shared"], [".ts", ".vue"]),
        "nuxt.config.ts",
      ].filter(
        (f) =>
          !["shared/routes.ts", "shared/endpoints.ts"].includes(f) && inCode(f),
      ),
    ).toEqual([]);
  });

  it("the progress views' addresses are built only in shared/nav.ts", () => {
    expect(
      typedOutside(code, ["shared/nav.ts"], /(?:PROGRESS_PATH\}|\/progress)\?/),
    ).toEqual([]);
  });

  it("the section paths are quoted only in shared/nav.ts", () => {
    // Links, page metadata, the sitemap and the docs paths read SECTION_PATHS
    // (and PROGRESS_PATH); a quoted section path anywhere else is a second
    // copy. Comments and the chapters' prose (which name a path in backticks)
    // may mention one.
    const paths = [...NAV_SECTIONS.map((s) => s.to), PROGRESS_PATH];
    const quoted = new RegExp(
      `["']/(?:${paths.map((p) => p.slice(1)).join("|")})["']`,
    );
    const inCode = (f: string) =>
      read(f)
        .split("\n")
        .some(
          (line) => !/^\s*(?:\*|\/\/|\/\*)/.test(line) && quoted.test(line),
        );
    expect(
      [...sources(["app"]), "shared/sitemap.ts", "shared/docs.ts"].filter(
        inCode,
      ),
    ).toEqual([]);
  });

  it("the JSON envelope and the 400 are built only in server/utils", () => {
    const handlers = sources(["server/api", "server/routes"], [".ts"]);
    expect(typedOutside(handlers, [], /success:\s*true/)).toEqual([]);
    expect(typedOutside(handlers, [], /Invalid query parameters/)).toEqual([]);
    expect(typedOutside(handlers, [], /statusMessage:\s*"Not Found"/)).toEqual(
      [],
    );
    expect(
      typedOutside(
        [...handlers, ...sources(["server/middleware"], [".ts"])],
        [],
        /statusMessage:\s*"Too Many Requests"/,
      ),
    ).toEqual([]);
  });

  it("the kanji range and the katakana fold are written only in shared/japanese.ts", () => {
    const files = [
      ...sources(["app", "server", "shared", "scripts"]),
      "nuxt.config.ts",
    ];
    expect(
      typedOutside(files, ["shared/japanese.ts"], /㐀-䶿|u4e00-\\u9fff/i),
    ).toEqual([]);
    expect(
      typedOutside(files, ["shared/japanese.ts"], /charCodeAt\(0\) - 0x60/),
    ).toEqual([]);
  });

  it("the JLPT levels are listed only in shared/jlpt.ts", () => {
    expect(
      typedOutside(
        [
          ...sources(["app", "server", "scripts"]).filter(
            (f) => !f.startsWith("app/pages/docs/"),
          ),
          "nuxt.config.ts",
        ],
        [],
        /\[\s*"N5",\s*"N4"/i,
      ),
    ).toEqual([]);
  });

  it("the page chrome is written only in AppShell", () => {
    const pages = sources(["app/pages", "app/components"], [".vue"]);
    expect(
      typedOutside(pages, ["app/components/AppShell.vue"], /season-backdrop"/),
    ).toEqual([]);
  });

  it("the Explore query string is built only in app/utils/seo.ts", () => {
    expect(
      typedOutside(
        sources(["app"], [".ts", ".vue"]),
        ["app/utils/seo.ts"],
        /\/explore\?/,
      ),
    ).toEqual([]);
  });

  it("the Explore sort ids are quoted as a sort's value only in shared/word-labels.ts", () => {
    // The core theme's diagram names a node "newest", which is not a sort, so
    // only a sort's value (sort: "…" or sort=…) counts as a second copy.
    expect(
      typedOutside(
        code,
        ["shared/word-labels.ts"],
        /sort:\s*["'](?:newest|oldest|easiest|reading)["']|sort=(?:newest|oldest|easiest|reading)\b/,
      ),
    ).toEqual([]);
  });

  it("the furigana join is written only in shared/stored-words.ts", () => {
    expect(
      typedOutside(
        sources(["app", "server", "shared", "scripts", "test"]),
        ["shared/stored-words.ts"],
        /\.map\(\(p\) => p\[0\]\)\.join\(""\)/,
      ),
    ).toEqual([]);
  });

  it("the open-word date gate is written only in shared/words.ts", () => {
    expect(
      typedOutside(
        sources(["app", "server", "shared"]),
        ["shared/words.ts"],
        /\.date\s*(?:<=|<|>=|>)\s*[A-Za-z_]/,
      ),
    ).toEqual([]);
  });

  it('the plural of "word" after a count is written only in shared/count.ts', () => {
    expect(
      typedOutside(
        sources(["app", "server", "shared", "scripts"]),
        ["shared/count.ts"],
        /["']word["']\s*:\s*["']words["']/,
      ),
    ).toEqual([]);
  });

  it("the section heading's type is written only as .section-title in tailwind.css", () => {
    expect(
      typedOutside(
        sources(["app"], [".vue"]),
        ["app/assets/css/tailwind.css"],
        /class="text-2xl font-serif font-bold text-stone-900 dark:text-white"/,
      ),
    ).toEqual([]);
  });

  it("the term heading's type is written only as .term-title in tailwind.css", () => {
    expect(
      typedOutside(
        sources(["app"], [".vue"]),
        ["app/assets/css/tailwind.css"],
        /font-serif font-bold text-stone-900 dark:text-white leading-none/,
      ),
    ).toEqual([]);
  });

  it("the list of season names is built only in shared/seasons.ts", () => {
    expect(
      typedOutside(
        sources(["app"], [".ts", ".vue"]),
        [],
        /SEASON_IDS\.map\(\(id\) => seasonName\(id\)/,
      ),
    ).toEqual([]);
  });

  it("a chip's paper is written only as .season-card in tailwind.css", () => {
    expect(
      typedOutside(
        sources(["app"], [".ts", ".vue"]),
        ["app/assets/css/tailwind.css"],
        /border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900\/50/,
      ),
    ).toEqual([]);
  });

  it("the kanji index's ungraded group key is written only in shared/word-labels.ts", () => {
    expect(
      typedOutside(
        [...sources(["app", "server", "shared"]), "nuxt.config.ts"],
        ["shared/word-labels.ts"],
        /(\?\? 99\b|=== 99\b)/,
      ),
    ).toEqual([]);
  });

  it("the chip's classes are written only in app/utils/chip.ts", () => {
    expect(
      typedOutside(
        sources(["app"], [".ts", ".vue"]),
        ["app/utils/chip.ts"],
        /season-chip tap-row|border-primary-500 bg-primary-500\/10 text-primary-700/,
      ),
    ).toEqual([]);
  });

  it("the page paper hex is written only in tailwind.css, as --canvas", () => {
    expect(
      typedOutside(
        sources(["app"], [".ts", ".vue"]),
        ["app/assets/css/tailwind.css"],
        /#fdfbf7|#0b0e14/i,
      ),
    ).toEqual([]);
  });

  it("the list of layer keys is built only in shared/word-labels.ts", () => {
    expect(
      typedOutside(
        [...sources(["app", "server", "shared"]), "nuxt.config.ts"],
        ["shared/word-labels.ts"],
        /\[\.\.\.\w*(?:STRATA|STRATUM_IDS)\w*[^\]]*"unstated"\]|"gairaigo",\s*"hybrid",\s*"unstated"/,
      ),
    ).toEqual([]);
  });

  it("the favicon swap is written only in shared/favicons.ts", () => {
    expect(
      typedOutside(
        [...sources(["app", "server", "shared"]), "nuxt.config.ts"],
        ["shared/favicons.ts"],
        /indexOf\(['"]\/light\/['"]\)/,
      ),
    ).toEqual([]);
  });

  it("sha256 of a pinned file is computed only in scripts/lib/pinned-file.mjs", () => {
    expect(
      typedOutside(
        sources(["scripts"]),
        ["scripts/lib/pinned-file.mjs"],
        /createHash\(["']sha256["']\)/,
      ),
    ).toEqual([]);
  });

  it("the HSTS value and the share-image resource policy are written only in shared/endpoints.ts", () => {
    expect(
      typedOutside(
        [
          ...sources(["app", "server", "scripts"]).filter(
            (f) => !f.startsWith("app/pages/docs/"),
          ),
          "nuxt.config.ts",
        ],
        [],
        /max-age=31536000|["']cross-origin["']/,
      ),
    ).toEqual([]);
  });

  it("the error-page copy is written only in shared/error-copy.ts", () => {
    expect(
      typedOutside(
        sources(["app", "server"]).filter(
          (f) => !f.startsWith("app/pages/docs/"),
        ),
        [],
        /Nothing at this address|Something went wrong|Page not found/,
      ),
    ).toEqual([]);
  });

  it("the 404 heading and detail are not retyped in the docs mock", () => {
    expect(
      typedOutside(
        sources(["app"]).filter((f) => f.startsWith("app/pages/docs/")),
        [],
        /Nothing at this address|The page may have moved/,
      ),
    ).toEqual([]);
  });

  it("an answer's card is held to one length, in the API and in the tables", () => {
    expect(
      typedOutside(
        sources(["server"]),
        ["server/utils/answer-schema.ts"],
        /\bcard:\s*z\.|\bz\.uuid\(\)/,
      ),
    ).toEqual([]);
    const lengths = walk("supabase/migrations", [".sql"]).flatMap((f) =>
      [...read(f).matchAll(/char_length\(card\) between 1 and (\d+)/g)].map(
        (m) => Number(m[1]),
      ),
    );
    expect(lengths.length).toBeGreaterThan(0);
    expect(new Set(lengths)).toEqual(new Set([MAX_CARD_LENGTH]));
  });

  it("the share image's size is set only in shared/limits.ts", () => {
    expect(
      typedOutside(code, ["shared/limits.ts"], /\b1200\b(?!px)[^\n]*\b630\b/),
    ).toEqual([]);
  });

  it("a part's and a kanji's address are built only in shared/nav.ts", () => {
    expect(
      typedOutside(
        sources(["app", "server", "shared"]),
        ["shared/nav.ts"],
        /`\/(?:parts|kanji)\/\$\{/,
      ),
    ).toEqual([]);
  });
});
