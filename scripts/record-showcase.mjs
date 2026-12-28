/**
 * Records the README's GIFs from the built app in Chromium, encoded with
 * ffmpeg: the tour (`.github/showcase.gif`, on a wide screen) and one short
 * clip per feature in `.github/gifs/`, at a phone's size so that its text can
 * be read in the README at the size it is shown.
 *
 *   pnpm build && pnpm assets:showcase
 *
 * Needs `ffmpeg` on the PATH and Playwright's Chromium
 * (`pnpm exec playwright install chromium`). The app runs on its own port and
 * is stopped afterwards; nothing is fetched from outside it.
 */
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { startBuiltServer } from "./lib/built-server.mjs";
import { ROOT, args } from "./lib/cli.mjs";
import { hydrated } from "../e2e/hydrated.ts";
import { STORAGE_KEYS } from "../shared/storage-keys.ts";

const PORT = 3200;
const BASE = `http://127.0.0.1:${PORT}`;
const GIFS = join(ROOT, ".github/gifs");
/** The page a clip is recorded on, and the width of its GIF. */
const PHONE = { width: 390, height: 600, gif: 390 };
const WIDE = { width: 1024, height: 640, gif: 832 };
const GIF_FPS = 10;
/** One season for every clip, so they match whatever the month they are recorded in. */
const SEASON = "sakura";

/**
 * The entry that the pitch accent and origin clips record, by its route date: a
 * word chosen from the generated data for having a Wiktionary etymology, morphemes,
 * a pitch accent, example sentences and another word read alike (一人, whose
 * "Also read" set has 独り). It is opened by route, so the clips do not change
 * with the day's word. A page that lacks the data fails the clip rather than
 * recording an empty state.
 */
const SHOWN_WORD = "2009-10-27";
/**
 * The day every clip is recorded as, in the app and in the browser: a past day
 * whose word has a headline, a pitch accent and example sentences (節). Many
 * words lack one of them, so the clips would otherwise depend on the date.
 */
const SHOWN_DAY = new Date("2026-12-26T12:00:00+09:00");
const KANJI = `/kanji/${encodeURIComponent("水")}`;

/** Each clip: a file name and the steps that play on a page of the built app. */
const clips = {
  showcase: async ({ page, open, pause, tap, scrollTo }) => {
    await open("/");
    await pause(1800);
    await tap(page.getByTestId("today-word"));
    await page.getByTestId("word-term").waitFor();
    await pause(1500);
    // The day's word has no parts to show; this one has every section.
    await open(`/words/${SHOWN_WORD}`);
    await pause(600);
    await scrollTo("#pitch-heading");
    await pause(2000);
    await open("/learn?level=N5");
    await pause(1200);
    await tap(page.getByTestId("quiz-right"));
    await pause(1500);
    await tap(page.getByTestId("learn-next"));
    await pause(900);
    await tap(page.getByTestId("quiz-right"));
    await pause(1500);
    await open(KANJI);
    await pause(1000);
    await scrollTo("#strokes-heading");
    await pause(1800);
    await open("/explore");
    await search(page, pause);
    await open("/");
    await pause(600);
    await tap(page.getByRole("button", { name: "Toggle color mode" }));
    await pause(1800);
  },
  "word-of-the-day": async ({ page, open, pause, tap, scrollTo }) => {
    await open("/");
    await scrollTo("#today-heading");
    await pause(1500);
    await tap(page.getByTestId("today-word"));
    await page.getByTestId("word-term").waitFor();
    await pause(1500);
    await scrollTo("#pitch-heading");
    await pause(1500);
    await scrollTo("#examples-heading");
    await pause(2200);
  },
  learn: async ({ page, open, pause, tap }) => {
    await open("/learn?level=N5");
    await pause(1500);
    await tap(page.getByTestId("quiz-right"));
    await pause(1500);
    await tap(page.getByTestId("learn-next"));
    await pause(1200);
    await tap(page.getByTestId("quiz-wrong").first());
    await pause(2000);
    await tap(page.getByTestId("learn-next"));
    await pause(1200);
    await open("/learn?view=kanji");
    await pause(1200);
    await tap(page.getByTestId("learn-reveal"));
    await pause(2200);
  },
  kana: async ({ page, open, pause, tap, scrollTo }) => {
    await open("/kana");
    await pause(1000);
    await scrollTo('[data-testid="kana-chart"]');
    await pause(1200);
    await tap(page.getByTestId("kana-chart").getByRole("link").nth(5));
    await pause(2500);
  },
  explore: async ({ page, open, pause, tap, scrollTo }) => {
    await open("/explore");
    await search(page, pause);
    await page.getByTestId("explore-search").fill("");
    await tap(page.getByTestId("filter-toggle"));
    await pause(700);
    await tap(page.getByTestId("facet-tab-level"));
    await pause(500);
    await tap(
      page.getByTestId("facet-level").getByRole("button", { name: /N5/ }),
    );
    await pause(900);
    await scrollTo('[data-testid="explore-answer"]');
    await pause(2000);
  },
  "pitch-accent": async ({ page, open, pause, tap, scrollTo }) => {
    await open(`/words/${SHOWN_WORD}`);
    await page.getByTestId("word-pitch").waitFor();
    await scrollTo("#pitch-heading");
    await pause(1800);
    await tap(page.getByText("How to read the diagram"));
    await pause(2000);
    await scrollTo("#sound-alikes-heading");
    await pause(2500);
  },
  kanji: async ({ open, pause, scrollTo }) => {
    await open(KANJI);
    await pause(1500);
    await scrollTo("#read-heading");
    await pause(1500);
    await scrollTo("#strokes-heading");
    await pause(2000);
    await scrollTo("#words-heading");
    await pause(2000);
  },
  "word-origins": async ({ page, open, pause, scrollTo }) => {
    await open(`/words/${SHOWN_WORD}`);
    await page.getByTestId("word-morphemes").waitFor();
    await scrollTo("#parts-heading");
    await pause(2200);
    await scrollTo("#sources-heading");
    await pause(2800);
  },
  seasons: async ({ page, open, pause, tap }) => {
    await open("/");
    await pause(1000);
    // Picks for the clip, not the season list (shared/seasons.ts owns that). A
    // season that no longer exists fails here, as its menu button is gone.
    for (const season of ["summer", "autumn"]) {
      await tap(page.getByRole("button", { name: "Change season" }));
      await pause(500);
      await tap(page.locator(`[data-season-option="${season}"]`));
      await pause(1500);
    }
    await tap(page.getByRole("button", { name: "Toggle color mode" }));
    await pause(1800);
  },
};

async function search(page, pause) {
  await pause(700);
  await page
    .getByTestId("explore-search")
    .pressSequentially("みず", { delay: 250 });
  await pause(1800);
}

/** Moves the page by `dy` at the pace of a thumb. */
const glide = (page, dy) =>
  page.evaluate(
    (by) =>
      new Promise((done) => {
        const from = scrollY;
        const start = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - start) / 700);
          scrollTo({
            top: from + by * (1 - (1 - t) ** 3),
            behavior: "instant",
          });
          if (t < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      }),
    dy,
  );

/** Shows where the next tap lands. */
const ring = (page, { x, y }) =>
  page.evaluate(
    ([left, top]) => {
      const dot = document.createElement("div");
      dot.style.cssText = `position:fixed;left:${left - 18}px;top:${top - 18}px;width:36px;height:36px;border-radius:50%;background:#0005;border:2px solid #fffc;z-index:2147483647;pointer-events:none`;
      document.documentElement.append(dot);
      setTimeout(() => dot.remove(), 300);
    },
    [x, y],
  );

/** Encodes frames, each shown until the next one's time (in seconds). */
const encode = (dir, frames, end, width, out) => {
  const list = frames.flatMap(({ at, data }, i) => {
    const file = join(dir, `${i}.png`);
    writeFileSync(file, Buffer.from(data, "base64"));
    const until = frames[i + 1]?.at ?? end;
    return [`file '${file}'`, `duration ${Math.max(0.001, until - at)}`];
  });
  // The concat reader ignores the last duration unless a file follows it.
  list.push(`file '${join(dir, `${frames.length - 1}.png`)}'`);
  const index = join(dir, "frames.txt");
  writeFileSync(index, list.join("\n"));
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      index,
      "-vf",
      `fps=${GIF_FPS},scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
      out,
    ],
    { stdio: "inherit" },
  );
};

const record = async (browser, name, run) => {
  const dir = mkdtempSync(join(tmpdir(), "showcase-"));
  const { gif, ...viewport } = name === "showcase" ? WIDE : PHONE;
  try {
    const context = await browser.newContext({
      viewport,
      colorScheme: "light",
      // Falling petals would redraw every frame of the GIF.
      reducedMotion: "reduce",
    });
    await context.addInitScript(
      ([key, season]) =>
        localStorage.getItem(key) ?? localStorage.setItem(key, season),
      [STORAGE_KEYS.seasonChoice, SEASON],
    );
    const page = await context.newPage();
    await page.clock.setFixedTime(SHOWN_DAY);
    const pause = (ms) => page.waitForTimeout(ms);

    // The browser's own frames, sharper than a video of them. A page that is
    // still loading is cut: `cut` is the time taken out so far.
    const frames = [];
    let cut = 0;
    let loading = true;
    const now = () => Date.now() / 1000;
    const cdp = await context.newCDPSession(page);
    cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
      if (!loading) frames.push({ at: metadata.timestamp - cut, data });
      cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "png" });

    const open = async (path) => {
      loading = true;
      const from = now();
      await page.goto(`${BASE}${path}`);
      await hydrated(page);
      await page.evaluate(() => document.fonts.ready);
      await pause(700);
      const { data } = await cdp.send("Page.captureScreenshot", {
        format: "png",
      });
      cut += now() - from;
      frames.push({ at: now() - cut, data });
      loading = false;
    };
    const scrollTo = async (selector) => {
      const target = page.locator(selector).first();
      await target.waitFor({ timeout: 5000 });
      const top = await target.evaluate((el) => el.getBoundingClientRect().top);
      await glide(page, top - 110);
    };
    const tap = async (target) => {
      await target.waitFor({ timeout: 5000 });
      // Left where it is if it shows; the header or a sticky bar may cover it.
      const shows = await target.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const at = document.elementFromPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        );
        return el.contains(at);
      });
      if (!shows) {
        const box = await target.boundingBox();
        await glide(page, box.y + box.height / 2 - viewport.height / 2);
      }
      const { x, y, width, height } = await target.boundingBox();
      await ring(page, { x: x + width / 2, y: y + height / 2 });
      await pause(350);
      await target.click();
    };
    await run({ page, open, pause, tap, scrollTo });
    const end = now() - cut;
    await context.close();

    const out =
      name === "showcase"
        ? join(ROOT, ".github/showcase.gif")
        : join(GIFS, `${name}.gif`);
    encode(dir, frames, end, gif, out);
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

const server = await startBuiltServer(PORT, BASE, { at: SHOWN_DAY });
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
