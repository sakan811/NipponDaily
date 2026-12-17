import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BGM_LOUDNESS_LUFS } from "~~/shared/audio";
import { OG_HEIGHT, OG_WIDTH } from "~~/shared/og-card";
import { API_ENDPOINTS } from "~~/shared/endpoints";
import { countWord } from "~~/shared/count";
import { KANJI_FREQ_RANKS } from "~~/shared/limits";
import { restoredMonth, type StoredEntry } from "~~/shared/stored-words";
import { nodeRangeText, stackOf } from "~~/shared/stack";
import { ROOT, read } from "../helpers/repo";

/**
 * Guards the claims in the docs that a figure outside them can contradict:
 * a version range, a loudness, a count over the data, a link to a chapter that
 * no longer holds what the link promises. `docs-sync.test.ts` guards names and
 * paths; this guards the numbers and the sentences built on them. When one
 * fails, fix the docs (or the code, if the code is what changed) and keep the
 * two in step; do not loosen the check.
 */

const DOCS_DIR = "app/pages/docs";
const DOC_PAGES = readdirSync(join(ROOT, DOCS_DIR))
  .filter((f) => f.endsWith(".vue"))
  .map((f) => `${DOCS_DIR}/${f}`);
const DOC_FILES = ["README.md", ...DOC_PAGES];

/** A file's prose: markup and line breaks removed, each `{{ }}` held by a § and each block end by a ¶. */
const prose = (text: string) =>
  text
    .replace(/<!-- docs:begin [\s\S]*?docs:end [\w-]+ -->/g, "")
    .replace(/\{\{[\s\S]*?\}\}/g, " § ")
    .replace(/<\/(?:p|li|td|th|dt|dd|h\d|aside|span|div|section)>/g, " ¶ ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

describe("the Node range", () => {
  // package.json owns it; the docs and the README read it from there.
  it("package.json states the range Nuxt supports", () => {
    const nuxt = JSON.parse(read("node_modules/nuxt/package.json")).engines
      .node as string;
    const ours = JSON.parse(read("package.json")).engines?.node as string;
    expect(nodeRangeText(ours)).toBe(nodeRangeText(nuxt));
  });
});

describe("stack versions the docs name", () => {
  const pkg = JSON.parse(read("package.json"));
  it("are read from package.json, not typed", () => {
    // "Nuxt 4", "Vue 3": a chapter says Nuxt {{ n }}, never a digit.
    const typed: string[] = [];
    for (const file of DOC_FILES)
      for (const m of prose(read(file)).matchAll(
        /\b(Nuxt|Vue|Tailwind CSS) (\d+)\b/g,
      ))
        typed.push(`${file}: ${m[0]}`);
    expect(typed).toEqual([]);
    expect(stackOf(pkg).nuxt).toBeGreaterThan(0);
  });
});

describe("counts the code can give", () => {
  // The seasons, the layers and the principles are lists in code or in a
  // chapter; a number or a name typed beside them goes stale when one is added.
  it("are not typed in the docs, the README or the chapter summaries", () => {
    const typed: string[] = [];
    const files = [...DOC_FILES, "shared/docs.ts"];
    for (const file of files)
      for (const m of prose(read(file)).matchAll(
        /\b(?:one|two|three|four|five|six|seven|eight|\d+) (?:seasons?|seasonal palettes?|principles|layers|chapters)\b/gi,
      ))
        typed.push(`${file}: ${m[0]}`);
    expect(typed).toEqual([]);
  });
});

describe("the loudness of the tracks", () => {
  const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
  const tracks = readdirSync(join(ROOT, "public/audio")).filter((f) =>
    f.endsWith(".mp3"),
  );

  // Skipped where ffmpeg is not installed; run it wherever the audio changes.
  describe.skipIf(!hasFfmpeg)("measured", () => {
    it.each(tracks)(
      "%s is the loudness shared/audio.ts states",
      (track) => {
        const out = spawnSync(
          "ffmpeg",
          [
            "-nostats",
            "-hide_banner",
            "-i",
            join(ROOT, "public/audio", track),
            "-af",
            "ebur128=framelog=quiet",
            "-f",
            "null",
            "-",
          ],
          { encoding: "utf8" },
        ).stderr;
        const measured = Number(out.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
        expect(Math.abs(measured - BGM_LOUDNESS_LUFS)).toBeLessThanOrEqual(0.5);
      },
      60_000,
    );
  });
});

describe("the download sizes the Adding words chapter quotes", () => {
  // These sit in scripts/lib/*.mjs, which the app cannot import, so the
  // chapter types the figure and this reads the pins to keep it honest.
  const text = prose(read(`${DOCS_DIR}/authoring.vue`));
  const mb = (bytes: number) => bytes / 1e6;
  const quoted = (re: RegExp) => Number(text.match(re)?.[1]);

  it("the Wiktionary dump", async () => {
    const { WIKTIONARY_DUMP } = await import(
      // @ts-expect-error — plain .mjs module without type declarations
      "../../scripts/lib/wiktionary-dump.mjs"
    );
    expect(quoted(/a (\d+) MB file/)).toBe(
      Math.round(mb(WIKTIONARY_DUMP.bytes)),
    );
  });

  it("the Tatoeba export", async () => {
    const { TATOEBA_EXPORT } = await import(
      // @ts-expect-error — plain .mjs module without type declarations
      "../../scripts/lib/tatoeba-export.mjs"
    );
    const total = Object.values(
      TATOEBA_EXPORT.files as Record<string, { bytes: number }>,
    ).reduce((n, f) => n + f.bytes, 0);
    expect(quoted(/about (\d+) MB that is never committed/)).toBe(
      Math.round(mb(total)),
    );
  });

  it("the UniDic archive (“about half a gigabyte”)", async () => {
    const { UNIDIC_ACCENT_SOURCE } = await import(
      // @ts-expect-error — plain .mjs module without type declarations
      "../../scripts/lib/unidic-accent.mjs"
    );
    expect(text).toMatch(/about half a gigabyte/);
    expect(mb(UNIDIC_ACCENT_SOURCE.bytes)).toBeGreaterThan(450);
    expect(mb(UNIDIC_ACCENT_SOURCE.bytes)).toBeLessThan(650);
  });
});

describe("the browsers the Development chapter names", () => {
  // The projects in playwright.config.ts and the chapter's install line must
  // agree, and CI's Playwright image must be the version package.json pins.
  const installed = (text: string) =>
    text
      .match(
        /playwright install (?:--with-deps )?((?:chromium|firefox|webkit| )+)/,
      )?.[1]
      ?.trim()
      .split(/\s+/)
      .sort();
  const chapter = prose(read(`${DOCS_DIR}/development.vue`));

  it("are the engines the Playwright projects run", () => {
    const config = read("playwright.config.ts").toLowerCase();
    for (const engine of installed(chapter)!)
      expect(config, engine).toContain(
        engine === "chromium"
          ? "desktop chrome"
          : `desktop ${engine === "webkit" ? "safari" : engine}`,
      );
  });

  it("come from the image CI runs the browser tests in", () => {
    const ci = read(".github/workflows/webpage-test.yml");
    const image = ci.match(/playwright:v([\d.]+)-/)?.[1];
    const pinned = read("pnpm-lock.yaml").match(
      /"@playwright\/test@([\d.]+)"/,
    )?.[1];
    expect(image).toBe(pinned);
  });
});

describe("sentences that list the same thing in two chapters", () => {
  // The furigana of an example sentence is backed by a contributor, kuromoji,
  // UniDic or Tatoeba's index. A chapter that lists the backers must list all.
  it("name every backer of a sentence's furigana", () => {
    const missing: string[] = [];
    for (const file of DOC_FILES)
      for (const sentence of prose(read(file)).split(/(?<=[.;]) /))
        if (/kuromoji/.test(sentence) && /Tatoeba's index/.test(sentence))
          if (!/UniDic/.test(sentence)) missing.push(`${file}: ${sentence}`);
    expect(missing).toEqual([]);
  });
});

describe("links between chapters", () => {
  it("only send a reader to the Roadmap while it lists something", () => {
    const roadmapHasItems = /<li[\s>]/.test(read(`${DOCS_DIR}/roadmap.vue`));
    const linking = DOC_PAGES.filter(
      (f) =>
        !f.endsWith("roadmap.vue") && read(f).includes('to="/docs/roadmap"'),
    );
    if (!roadmapHasItems) expect(linking).toEqual([]);
  });
});

describe("the prose", () => {
  it("has no word written twice in a row", () => {
    // "that that" and "had had" are grammatical; anything else is a slip.
    const allowed = new Set(["that", "had"]);
    const slips: string[] = [];
    for (const file of DOC_FILES)
      for (const m of prose(read(file)).matchAll(/\b([A-Za-z]{2,}) \1\b/g))
        if (!allowed.has(m[1]!.toLowerCase())) slips.push(`${file}: ${m[0]}`);
    expect(slips).toEqual([]);
  });
});

describe("figures typed in a chapter that code could not generate", () => {
  it("the API example is a real entry", () => {
    const m = read(`${DOCS_DIR}/api.vue`).match(
      /const example = `([\s\S]*?)`;/,
    );
    const example = JSON.parse(m![1]!) as {
      data: { entry: { date: string }; prev: { date: string; term: string } };
    };
    const [y, mo] = example.data.entry.date.split("-");
    // As the app reads it: the file stores tags as codes.
    const month = restoredMonth(
      JSON.parse(read(`data/words/${y}-${mo}.json`)) as StoredEntry[],
      JSON.parse(read("data/reference/pos.json")).pos,
    );
    const real = month.find((e) => e.date === example.data.entry.date)!;
    // abridged: every field it shows must be the entry's own
    expect(real).toMatchObject(example.data.entry);
  });

  it("the share image size the API chapter states is the card's", () => {
    const og = API_ENDPOINTS.find((e) => e.path === "/og.png")!;
    expect(og.returns).toContain(`${OG_WIDTH} by ${OG_HEIGHT}`);
  });

  it("the Tatoeba export is five files, as Adding words says", async () => {
    const { TATOEBA_EXPORT } = await import(
      // @ts-expect-error — plain .mjs module without type declarations
      "../../scripts/lib/tatoeba-export.mjs"
    );
    const n = Object.keys(TATOEBA_EXPORT.files).length;
    expect(
      prose(read(`${DOCS_DIR}/authoring.vue`)).match(/\b(\w+) files of a/)?.[1],
    ).toBe(countWord(n));
  });

  it("the principles are grouped as Core theme lists them", () => {
    const page = read(`${DOCS_DIR}/core-theme.vue`);
    const block = page.slice(page.indexOf('data-testid="principles"'));
    const groups = [...block.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1]);
    expect(groups).toEqual([
      "Features",
      "Visual",
      "Device compatibility",
      "Data",
      "Accuracy of the data",
      "Citation of the data",
      "Privacy",
    ]);
    for (const part of block.split("<h3>").slice(1))
      expect(part, part.slice(0, 30)).toContain("<li>");
  });

  it("no kanji in the reference ranks beyond the range the kanji page states", () => {
    const { kanji } = JSON.parse(read("data/reference/kanji.json")) as {
      kanji: Record<string, { freq?: number }>;
    };
    const ranks = Object.values(kanji).flatMap((k) => k.freq ?? []);
    expect(Math.max(...ranks)).toBeLessThanOrEqual(KANJI_FREQ_RANKS);
  });
});
