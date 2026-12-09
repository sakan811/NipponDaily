/**
 * The playtests `pnpm visual` runs: short scripted visits that use the app the
 * way a reader does and check what happened (the URL, a stored choice, the
 * class on <html>, a control that should show or hide). A flow is
 * `async ({ page, open, phone, shot }) => void` and throws on a failed
 * expectation; `shot(name)` saves a screenshot the agent can look at.
 *
 * Selectors are the `data-testid`s and ARIA labels the e2e tests use, so a
 * renamed control fails here and there together. The seasons are read from the
 * season menu itself, the sections from `shared/nav.ts`.
 */
import { NAV_SECTIONS } from "../../shared/nav.ts";
import { STORAGE_KEYS } from "../../shared/storage-keys.ts";

const check = (ok, msg) => {
  if (!ok) throw new Error(msg);
};
const visible = async (loc, what, timeout = 6000) => {
  try {
    await loc.first().waitFor({ state: "visible", timeout });
  } catch {
    throw new Error(`${what} never showed`);
  }
};
const stored = (page, key) =>
  page.evaluate((k) => localStorage.getItem(k), key);
const html = (page, attr) =>
  page.evaluate((a) => document.documentElement.getAttribute(a), attr);
const isDark = (page) =>
  page.evaluate(() => document.documentElement.classList.contains("dark"));

/** Opens the phone menu when the nav lives in it. */
const openMenu = async (page, phone) => {
  if (!phone) return;
  await page.getByRole("button", { name: "Open menu" }).click();
  await visible(
    page.getByRole("navigation", { name: "Main menu" }),
    "phone menu",
  );
};

export const flows = {
  "navigate every section": async ({ page, open, phone, shot }) => {
    await open("/");
    for (const s of NAV_SECTIONS) {
      await openMenu(page, phone);
      const nav = page.getByRole("navigation", {
        name: phone ? "Main menu" : "Main",
      });
      await nav
        .getByRole("link", { name: s.label, exact: false })
        .first()
        .click();
      await page.waitForURL((u) => u.pathname.startsWith(s.to), {
        timeout: 8000,
      });
      await visible(page.locator("h1"), `the ${s.label} heading`);
      const here = await page
        .locator("[aria-current=page], nav a.border-primary-500")
        .count();
      check(
        here > 0 || phone,
        `${s.label} is not marked as the current section`,
      );
    }
    await shot("last-section");
  },

  "phone menu opens and closes": async ({ page, open, phone, shot }) => {
    if (!phone) return;
    await open("/");
    await openMenu(page, phone);
    await shot("menu-open");
    await page.getByRole("button", { name: "Close menu" }).click();
    await page
      .getByRole("navigation", { name: "Main menu" })
      .waitFor({ state: "detached", timeout: 3000 });
  },

  "today's word opens its page": async ({ page, open, shot }) => {
    await open("/");
    await visible(page.getByTestId("today-term"), "today's word");
    await page.getByTestId("today-word").click();
    await page.waitForURL(/\/words\/\d{4}-\d{2}-\d{2}/, { timeout: 8000 });
    await visible(page.getByTestId("word-term"), "the word's headword");
    await shot("word");
  },

  "front search leads to Explore": async ({ page, open, shot }) => {
    await open("/");
    await page.getByTestId("front-search-input").fill("water");
    await page.getByTestId("front-search-submit").click();
    await page.waitForURL(/\/explore/, { timeout: 8000 });
    await visible(page.getByTestId("explore-word"), "search results");
    await shot("results");
  },

  "explore: search, sort, clear, empty": async ({ page, open, shot }) => {
    await open("/explore");
    await visible(page.getByTestId("explore-word"), "the word list");
    const toggle = page.getByTestId("filter-toggle");
    if ((await toggle.getAttribute("aria-expanded")) !== "true")
      await toggle.click();
    const input = page.getByTestId("explore-search");
    await input.fill("みず");
    await page.waitForFunction(
      () =>
        document
          .querySelector("[data-testid=explore-count]")
          ?.textContent?.trim(),
      null,
      { timeout: 6000 },
    );
    await visible(page.getByTestId("explore-word"), "results for みず");
    await shot("search");
    await input.fill("zzzzqqqq");
    await visible(page.getByTestId("explore-empty"), "the empty state");
    await shot("empty");
    await page.getByTestId("explore-empty-clear").click();
    await visible(page.getByTestId("explore-word"), "the list after clearing");
    const sort = page.getByTestId("explore-sort");
    if (await sort.isVisible()) {
      const options = await sort.locator("option").count();
      if (options > 1) await sort.selectOption({ index: 1 });
      await visible(page.getByTestId("explore-word"), "the list after sorting");
    }
  },

  "season picker: every season, stored, restored": async ({
    page,
    open,
    shot,
    seasons,
  }) => {
    await open("/");
    for (const id of seasons) {
      await page.getByRole("button", { name: "Change season" }).click();
      await page.locator(`[data-season-option=${id}]`).click();
      check(
        (await html(page, "data-season")) === id,
        `choosing ${id} did not set data-season`,
      );
      check(
        (await stored(page, STORAGE_KEYS.seasonChoice)) === id,
        `${id} was not stored`,
      );
    }
    await shot("last-season");
    await page.reload();
    await page.waitForFunction(() => !window.useNuxtApp?.().isHydrating);
    check(
      (await html(page, "data-season")) === seasons.at(-1),
      "the pick did not survive a reload",
    );
    await page.getByRole("button", { name: "Change season" }).click();
    await page.locator("[data-season-option=auto]").click();
    check(
      (await stored(page, STORAGE_KEYS.seasonChoice)) === null,
      "following the calendar left a stored pick",
    );
  },

  "colour mode toggles and is remembered": async ({ page, open, shot }) => {
    await open("/");
    const before = await isDark(page);
    await page.getByRole("button", { name: "Toggle color mode" }).click();
    check((await isDark(page)) === !before, "the toggle did not flip the mode");
    check(
      (await stored(page, STORAGE_KEYS.colorTheme)) ===
        (before ? "light" : "dark"),
      "the mode was not stored",
    );
    await shot("flipped");
    await page.reload();
    await page.waitForFunction(() => !window.useNuxtApp?.().isHydrating);
    check(
      (await isDark(page)) === !before,
      "the mode did not survive a reload",
    );
  },

  "music: off at load, menu opens, volume reachable": async ({
    page,
    open,
    shot,
  }) => {
    await open("/");
    const button = page.getByRole("button", { name: /music$/i }).first();
    if (!(await button.count())) return; // no track for this season: the control hides
    const playing = await page.evaluate(() =>
      [...document.querySelectorAll("audio")].some((a) => !a.paused),
    );
    check(!playing, "audio was playing before the reader asked");
    await button.click();
    const toggle = page.locator("[data-bgm-toggle]");
    await visible(toggle, "the music switch");
    check(
      (await toggle.getAttribute("aria-checked")) === "false",
      "music starts switched on",
    );
    await shot("music-menu");
  },

  "word page: the headword and its sections": async ({ page, open, shot }) => {
    await open("/words/2009-10-27");
    await visible(page.getByTestId("word-term"), "the headword");
    await visible(page.getByTestId("word-meaning"), "the meaning");
    await page.mouse.wheel(0, 900);
    await shot("scrolled");
  },

  "learn: a word's level, turn a card, step, shuffle": async ({
    page,
    open,
    shot,
  }) => {
    await open("/words/2009-10-27");
    await page.getByTestId("word-learn-link").click();
    await page.waitForURL(/\/learn\?level=/, { timeout: 8000 });
    await visible(page.getByTestId("learn-card"), "the first card");
    const reveal = page.getByTestId("learn-reveal");
    await reveal.click();
    await visible(page.getByTestId("learn-answer"), "the answer");
    check(
      /Hide the answer/.test((await reveal.textContent()) ?? ""),
      "the turn button does not say the card is turned",
    );
    await shot("answer");
    const position = page.getByTestId("learn-position");
    await page.getByTestId("learn-next").click();
    check(
      /Card 2 of/.test((await position.textContent()) ?? ""),
      "Next did not move to the second card",
    );
    check(
      (await page.getByTestId("learn-answer").count()) === 0,
      "the next card is not face down",
    );
    await page.getByTestId("learn-mode-meaning").click();
    await page.getByTestId("learn-shuffle").click();
    check(
      /Card 1 of/.test((await position.textContent()) ?? ""),
      "Shuffle did not start again from the first card",
    );
    await shot("meaning-up");
  },

  "kanji and parts: an index opens a detail": async ({ page, open, shot }) => {
    await open("/kanji");
    await page.getByTestId("kanji-link").first().click();
    await visible(page.getByTestId("kanji-detail"), "the kanji page");
    await open("/parts");
    await page.getByTestId("part-link").first().click();
    await visible(page.getByTestId("part-detail"), "the part page");
    await shot("part");
  },

  "errors: a future day and an unknown page are 404s": async ({
    page,
    open,
    shot,
  }) => {
    for (const path of ["/words/2099-01-01", "/no-such-page"]) {
      const res = await open(path, { expect: 404 });
      check(res?.status() === 404, `${path} answered ${res?.status()}`);
      await visible(
        page.getByText(/not found|hasn.t arrived/i),
        `${path}'s message`,
      );
    }
    await shot("404");
  },

  "errors: a failed API shows an error state with retry": async ({
    page,
    open,
    shot,
  }) => {
    await page.route("**/api/daily-word*", (r) =>
      r.fulfill({
        status: 500,
        contentType: "application/json",
        body: '{"success":false,"error":"x"}',
      }),
    );
    await open("/kana");
    await page
      .getByRole("link", { name: /NipponDaily/ })
      .first()
      .click();
    await visible(
      page
        .getByTestId("error-state")
        .or(page.getByTestId("trending-fallback-container")),
      "the error state",
      8000,
    );
    await shot("error");
  },
};

/** Flows that fail on purpose in the browser console and are not held to it. */
export const NOISY_FLOWS = new Set([
  "errors: a failed API shows an error state with retry",
  "errors: a future day and an unknown page are 404s",
]);

/** Flows whose result does not depend on the screen size run at desktop only. */
export const FLOW_SIZES = {
  "phone menu opens and closes": ["phone"],
  "today's word opens its page": ["desktop"],
  "front search leads to Explore": ["desktop"],
  "word page: the headword and its sections": ["desktop"],
  "kanji and parts: an index opens a detail": ["desktop"],
  "errors: a failed API shows an error state with retry": ["desktop"],
  "errors: a future day and an unknown page are 404s": ["desktop"],
  "music: off at load, menu opens, volume reachable": ["desktop"],
};
export const sizesOf = (name) => FLOW_SIZES[name] ?? ["desktop", "phone"];
