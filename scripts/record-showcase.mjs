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
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { ROOT } from "./lib/cli.mjs";
import { hydrated } from "../e2e/hydrated.ts";

const PORT = 3200;
const BASE = `http://127.0.0.1:${PORT}`;
const GIFS = join(ROOT, ".github/gifs");
const SIZE = { width: 1280, height: 800 };
/** The GIF's width and frame rate: small enough for a README, smooth enough to follow. */
const GIF_WIDTH = 560;
const GIF_FPS = 6;

const server = spawn("node", [".output/server/index.mjs"], {
  cwd: ROOT,
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(PORT) },
  stdio: "ignore",
});

const waitForServer = async () => {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`The built app did not answer on ${BASE}; run pnpm build.`);
};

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
    await scroll(900);
    await pause(1200);
    await exploreSearch({ page, open, pause });
    await open(`/kanji/${encodeURIComponent("水")}`);
    await pause(2000);
    await seasons({ page, open, pause });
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
  kanji: async ({ open, pause }) => {
    await open("/kanji");
    await pause(1200);
    await open(`/kanji/${encodeURIComponent("水")}`);
    await pause(2500);
  },
  "pitch-accent": wordSection("word-pitch"),
  "word-origins": wordSection("word-morphemes", "word-sources"),
  examples: wordSection("word-examples"),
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

/** Dark mode, then the seasons restyle the page. */
async function seasons({ page, open, pause }) {
  await open("/");
  await pause(800);
  await page.getByRole("button", { name: "Toggle color mode" }).click();
  await pause(1500);
  // A pick for the tour, not the season list (shared/seasons.ts owns that;
  // Node cannot load it, as it imports without extensions). A season that no
  // longer exists fails here, as its menu button is gone.
  for (const season of ["sakura", "summer", "autumn"]) {
    await page.getByRole("button", { name: "Change season" }).click();
    await pause(500);
    await page.locator(`[data-season-option="${season}"]`).click();
    await pause(1800);
  }
}

/** The word of the day's entry, scrolled to one of its sections (the first that it has). */
function wordSection(testId, ...fallbacks) {
  return async ({ page, open, pause, scroll }) => {
    await open("/");
    await page.getByTestId("today-word").click();
    await page.getByTestId("word-term").waitFor();
    await pause(800);
    let section = page.getByTestId(testId);
    for (const id of fallbacks) section = section.or(page.getByTestId(id));
    section = section.first();
    await section.waitFor();
    const top = await section.evaluate((el) => el.getBoundingClientRect().top);
    await scroll(Math.max(0, top - 120), 14);
    await pause(2500);
    await scroll(300);
    await pause(1200);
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

try {
  await waitForServer();
  mkdirSync(GIFS, { recursive: true });
  const only = process.argv.slice(2);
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
