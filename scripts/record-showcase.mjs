/**
 * Records the README's GIFs from the built app in Chromium, encoded with
 * ffmpeg: the tour (`.github/showcase.gif`: the word of the day, Explore, a
 * kanji page, dark mode and a change of season) and one short clip per
 * feature in `.github/gifs/`.
 *
 *   pnpm build && pnpm assets:showcase
 *
 * Needs `ffmpeg` on the PATH and Playwright's Chromium
 * (`pnpm exec playwright install chromium`). The app runs on its own port and
 * is stopped afterwards; nothing is fetched from outside it.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { startBuiltServer } from "./lib/built-server.mjs";
import { ROOT, args } from "./lib/cli.mjs";
import { hydrated } from "../e2e/hydrated.ts";

const PORT = 3200;
const BASE = `http://127.0.0.1:${PORT}`;
const GIFS = join(ROOT, ".github/gifs");
const SIZE = { width: 1280, height: 800 };
/** The GIF's width and frame rate: small enough for a README, smooth enough to follow. */
const GIF_WIDTH = 560;
const GIF_FPS = 6;

/**
 * The entry that the pitch accent, origin and example clips record, by its route date: a
 * word chosen from the generated data for having a Wiktionary etymology, morphemes,
 * a pitch accent, example sentences and another word read alike (一人, whose
 * "Also read" set has 独り). It is opened by route, so the clips do not change
 * with the day's word. A page that lacks the data fails the clip rather than
 * recording an empty state.
 */
const SHOWN_WORD = "2009-10-27";

/** Each clip: a file name and the steps that play on a page of the built app. */
const clips = {
  showcase: async ({ page, open, pause, scroll }) => {
    await open("/");
    await page.getByTestId("today-term").waitFor();
    await pause(2000);
    await page.getByTestId("today-word").click();
    await page.getByTestId("word-term").waitFor();
    await pause(1200);
    await scroll(900);
    await pause(1200);
    await exploreSearch({ page, open, pause });
    await kanjiStrokes({ page, open, pause, scroll });
    await seasons({ page, open, pause }, ["sakura"]);
  },
  "word-of-the-day": async ({ page, open, pause, scroll }) => {
    await open("/");
    await page.getByTestId("today-term").waitFor();
    await pause(2000);
    await page.getByTestId("today-word").click();
    await page.getByTestId("word-term").waitFor();
    await pause(1200);
    await scroll(900);
    await pause(1500);
  },
  explore: async (c) => exploreSearch(c),
  patterns: async ({ open, pause, scroll }) => {
    await open("/patterns");
    await pause(1200);
    await scroll(1400, 16);
    await pause(1200);
    await scroll(1400, 16);
    await pause(1200);
  },
  parts: async ({ page, open, pause, scroll }) => {
    await open("/parts");
    await pause(1200);
    await scroll(800);
    await page.getByTestId("part-link").first().click();
    await page.getByTestId("part-detail").waitFor();
    await pause(1200);
    await scroll(600);
    await pause(1200);
  },
  learn: async ({ page, open, pause }) => {
    await open("/learn?level=N5");
    await page.getByTestId("learn-card").waitFor();
    await pause(1500);
    await page.getByTestId("quiz-right").click();
    await pause(1800);
    await page.getByTestId("learn-next").click();
    await pause(1200);
    await page.getByTestId("learn-mode-meaning").click();
    await pause(1200);
    await page.getByTestId("learn-reveal").click();
    await pause(1800);
    await page.getByTestId("learn-sentence-show").click();
    await pause(2200);
    await page.getByTestId("learn-set-jump").fill("2");
    await pause(800);
    await page.getByTestId("learn-set-go").click();
    await pause(1800);
    await page.getByTestId("learn-view-kana").click();
    await pause(1500);
    await page.getByTestId("quiz-right").click();
    await pause(1800);
  },
  kanji: async (c) => {
    await c.open("/kanji");
    await c.pause(1200);
    await kanjiStrokes(c);
  },
  "pitch-accent": wordSection(["word-pitch"], {
    date: SHOWN_WORD,
    after: async ({ page, pause, scroll }) => {
      await page.getByText("How to read the diagram").click();
      await pause(1500);
      await scrollTo(page, scroll, "#sound-alikes-heading");
      await pause(2000);
    },
  }),
  "word-origins": wordSection(["word-morphemes", "word-sources"], {
    date: SHOWN_WORD,
    after: async ({ page, pause, scroll }) => {
      await scrollTo(page, scroll, "#sources-heading");
      await pause(2500);
    },
  }),
  examples: wordSection(["word-examples"], { date: SHOWN_WORD }),
  seasons: async (c) => {
    await c.open("/");
    await c.pause(800);
    await seasons(c);
  },
  kana: async ({ open, pause, scroll }) => {
    await open("/kana");
    await pause(1200);
    await scroll(900);
    await pause(1200);
  },
};

async function exploreSearch({ page, open, pause }) {
  await open("/explore");
  const search = page.getByTestId("explore-search");
  await pause(800);
  await search.pressSequentially("みず", { delay: 200 });
  await pause(1500);
  await search.fill("");
  await page.getByTestId("facet-tab-level").click();
  await pause(500);
  await page
    .getByTestId("facet-level")
    .getByRole("button", { name: /N5/ })
    .click();
  await pause(1500);
}

/** One kanji's page, then its stroke order. */
async function kanjiStrokes({ page, open, pause, scroll }) {
  await open(`/kanji/${encodeURIComponent("水")}`);
  await pause(1200);
  await scrollTo(page, scroll, "#strokes-heading");
  await pause(2500);
}

/** Dark mode, then the seasons restyle the page. */
async function seasons(
  { page, open, pause },
  picks = ["sakura", "summer", "autumn"],
) {
  await open("/");
  await pause(800);
  await page.getByRole("button", { name: "Toggle color mode" }).click();
  await pause(1500);
  // A pick for the tour, not the season list (shared/seasons.ts owns that;
  // Node cannot load it, as it imports without extensions). A season that no
  // longer exists fails here, as its menu button is gone.
  for (const season of picks) {
    await page.getByRole("button", { name: "Change season" }).click();
    await pause(500);
    await page.locator(`[data-season-option="${season}"]`).click();
    await pause(1800);
  }
}

/** Scrolls so that the element matching `selector` sits just below the header. */
async function scrollTo(page, scroll, selector) {
  const target = page.locator(selector).first();
  await target.waitFor();
  const top = await target.evaluate((el) => el.getBoundingClientRect().top);
  await scroll(Math.max(0, top - 220), 14);
}

/**
 * An entry scrolled to its section: one of the `testIds` (a section with no data
 * shows an empty state with none of them, which fails the clip). The
 * entry is opened by its route `date`. `after` plays the clip's own ending;
 * without it the clip stays on the section.
 */
function wordSection(testIds, { date, after }) {
  return async (c) => {
    const { page, open, pause, scroll } = c;
    await open(`/words/${date}`);
    await page.getByTestId("word-term").waitFor();
    await pause(800);
    let section = page.getByTestId(testIds[0]);
    for (const id of testIds.slice(1))
      section = section.or(page.getByTestId(id));
    section = section.first();
    await section.waitFor({ timeout: 5000 });
    const top = await section.evaluate((el) => el.getBoundingClientRect().top);
    await scroll(Math.max(0, top - 220), 14);
    await pause(2500);
    if (after) await after(c);
  };
}

const record = async (browser, name, run) => {
  const dir = mkdtempSync(join(tmpdir(), "showcase-"));
  try {
    const context = await browser.newContext({
      viewport: SIZE,
      recordVideo: { dir, size: SIZE },
      colorScheme: "light",
    });
    const page = await context.newPage();
    // The video starts with the page; the GIF starts at the first painted one.
    const recordingFrom = Date.now();
    let trim = null;
    const pause = (ms) => page.waitForTimeout(ms);
    // Clicks before hydration are lost.
    const open = async (path) => {
      await page.goto(`${BASE}${path}`);
      await hydrated(page);
      trim ??= (Date.now() - recordingFrom) / 1000;
    };
    const scroll = async (dy, steps = 12) => {
      for (let i = 0; i < steps; i++) {
        await page.mouse.wheel(0, dy / steps);
        await pause(60);
      }
    };
    await run({ page, open, pause, scroll });
    await context.close();

    const video = readdirSync(dir).find((f) => f.endsWith(".webm"));
    if (!video) throw new Error("Playwright wrote no video.");
    const out =
      name === "showcase"
        ? join(ROOT, ".github/showcase.gif")
        : join(GIFS, `${name}.gif`);
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-ss",
        String(trim ?? 0),
        "-i",
        join(dir, video),
        "-vf",
        `fps=${GIF_FPS},scale=${GIF_WIDTH}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
        out,
      ],
      { stdio: "inherit" },
    );
    console.log(`Wrote ${out} (${Math.round(statSync(out).size / 1024)} kB)`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const only = args;
const unknown = only.filter((name) => !(name in clips));
if (unknown.length)
  throw new Error(
    `No clip named ${unknown.join(", ")}. The clips are ${Object.keys(clips).join(", ")}.`,
  );

const server = await startBuiltServer(PORT, BASE);
try {
  mkdirSync(GIFS, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  for (const [name, run] of Object.entries(clips)) {
    if (only.length && !only.includes(name)) continue;
    await record(browser, name, run);
  }
  await browser.close();
} finally {
  server.kill();
}
