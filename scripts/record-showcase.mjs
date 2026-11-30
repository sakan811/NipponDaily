/**
 * Records the README's showcase GIF (`.github/showcase.gif`): a short tour
 * of the built app in Chromium, the word of the day, Explore, a kanji page,
 * dark mode and a change of season, encoded with ffmpeg.
 *
 *   pnpm build && pnpm assets:showcase
 *
 * Needs `ffmpeg` on the PATH and Playwright's Chromium
 * (`pnpm exec playwright install chromium`). The app runs on its own port and
 * is stopped afterwards; nothing is fetched from outside it.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { ROOT } from "./lib/cli.mjs";
import { hydrated } from "../e2e/hydrated.ts";

const PORT = 3200;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = join(ROOT, ".github/showcase.gif");
const SIZE = { width: 1280, height: 800 };
/** The GIF's width and frame rate: small enough for a README, smooth enough to follow. */
const GIF_WIDTH = 720;
const GIF_FPS = 8;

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

const dir = mkdtempSync(join(tmpdir(), "showcase-"));
try {
  await waitForServer();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: SIZE,
    recordVideo: { dir, size: SIZE },
    colorScheme: "light",
  });
  const page = await context.newPage();
  // The video starts with the page; the GIF starts at the first painted one.
  const recordingFrom = Date.now();
  const pause = (ms) => page.waitForTimeout(ms);
  // Clicks before hydration are lost.
  const open = async (path) => {
    await page.goto(`${BASE}${path}`);
    await hydrated(page);
  };
  const scroll = async (dy, steps = 12) => {
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, dy / steps);
      await pause(60);
    }
  };

  // The word of the day, read down the entry.
  await open("/");
  await page.getByTestId("today-term").waitFor();
  const trim = (Date.now() - recordingFrom) / 1000;
  await pause(2000);
  await page.getByTestId("today-word").click();
  await page.getByTestId("word-term").waitFor();
  await pause(1200);
  await scroll(900);
  await pause(1200);
  await scroll(900);
  await pause(1200);

  // Explore: a search, then a level.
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

  // A kanji page draws its strokes.
  await open(`/kanji/${encodeURIComponent("水")}`);
  await pause(2000);

  // Dark mode, then the seasons restyle the page.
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

  await context.close();
  await browser.close();

  const video = readdirSync(dir).find((f) => f.endsWith(".webm"));
  if (!video) throw new Error("Playwright wrote no video.");
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-ss",
      String(trim),
      "-i",
      join(dir, video),
      "-vf",
      `fps=${GIF_FPS},scale=${GIF_WIDTH}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
      OUT,
    ],
    { stdio: "inherit" },
  );
  const kb = Math.round(statSync(OUT).size / 1024);
  console.log(`Wrote ${OUT} (${kb} kB)`);
} finally {
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
