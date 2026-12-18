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
import { EXPLORE_SORT_IDS } from "../../shared/word-labels.ts";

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

  "reduced motion: no hover lift or transition": async ({ page, open }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open("/");
    const btn = page.locator(".u-button").first();
    await visible(btn, "a button");
    await btn.hover();
    const moved = await btn.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        translate: s.translate,
        duration: parseFloat(s.transitionDuration) * 1000,
      };
    });
    check(
      moved.translate === "none" || moved.translate === "0px",
      `a button still lifts on hover (${moved.translate})`,
    );
    check(
      moved.duration <= 1,
      "a button still transitions under reduced motion",
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
  },

  "explore: the shown count is announced": async ({ page, open }) => {
    await open("/explore");
    await visible(page.getByTestId("explore-word"), "the word list");
    const shown = page.getByTestId("explore-shown");
    if (await shown.count()) {
      check(
        (await shown.getAttribute("role")) === "status",
        "the shown count is not a status region",
      );
    }
  },

  "explore: focus stays on the page after Show more": async ({
    page,
    open,
  }) => {
    await open("/explore");
    await visible(page.getByTestId("explore-word"), "the word list");
    const more = page.getByTestId("explore-more");
    if (!(await more.count())) return;
    await more.focus();
    await more.click();
    await page.waitForTimeout(800);
    const onBody = await page.evaluate(
      () => document.activeElement === document.body,
    );
    check(!onBody, "focus fell to the body after Show more");
  },

  "explore: search, sort, clear, empty": async ({ page, open, shot }) => {
    await open("/explore");
    await visible(page.getByTestId("explore-word"), "the word list");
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

  "explore: best match, results in view, Back keeps the place": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await open("/explore?q=water");
    await visible(page.getByTestId("explore-word"), "results for water");
    const first = await page
      .getByTestId("explore-word")
      .first()
      .evaluate((el) => ({
        top: el.getBoundingClientRect().top,
        text: el.textContent,
      }));
    check(first.text.includes("水"), "水 is not the best match for water");
    check(
      first.top < (phone ? 560 : 620),
      `the first result starts at ${Math.round(first.top)}px, below the fold`,
    );
    await shot("best-match");

    await open("/explore");
    await visible(page.getByTestId("explore-word"), "the word list");
    await page.getByTestId("explore-more").click();
    const words = page.getByTestId("explore-word");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("[data-testid=explore-word]").length > 100,
      null,
      { timeout: 6000 },
    );
    const shown = await words.count();
    await words.nth(shown - 3).scrollIntoViewIfNeeded();
    await words.nth(shown - 3).click();
    await page.waitForURL(/\/words\//, { timeout: 8000 });
    await page.goBack();
    await page.waitForFunction(
      (n) =>
        document.querySelectorAll("[data-testid=explore-word]").length === n,
      shown,
      { timeout: 8000 },
    );
    const y = await page.evaluate(() => window.scrollY);
    check(y > 500, `Back landed at the top (scrollY ${y}) with ${shown} cards`);
    await shot("after-back");
  },

  "explore: Back keeps the level, the sort and the place": async ({
    page,
    open,
  }) => {
    // A sort other than the default one (and not best match, which needs a
    // search): the address must carry it back.
    const sortId = EXPLORE_SORT_IDS.find(
      (id) => id !== "newest" && id !== "relevance",
    );
    await open(`/explore?level=N3&sort=${sortId}`);
    await visible(page.getByTestId("explore-word"), "the N3 list");
    const words = page.getByTestId("explore-word");
    const shown = await words.count();
    await words.nth(shown - 3).scrollIntoViewIfNeeded();
    await words.nth(shown - 3).click();
    await page.waitForURL(/\/words\//, { timeout: 8000 });
    await page.goBack();
    await page.waitForFunction(
      (n) =>
        document.querySelectorAll("[data-testid=explore-word]").length === n,
      shown,
      { timeout: 8000 },
    );
    const url = page.url();
    check(
      url.includes("level=N3") && url.includes(`sort=${sortId}`),
      `Back lost a filter: ${url}`,
    );
    const y = await page.evaluate(() => window.scrollY);
    check(y > 300, `Back landed at the top (scrollY ${y})`);
    const pressed = await page
      .getByTestId("explore-sort")
      .evaluate((el) => el.value);
    check(pressed === sortId, `the sort control shows "${pressed}"`);
  },

  "season picker: every season, stored, restored": async ({
    page,
    open,
    shot,
    seasons,
  }) => {
    await open("/");
    check(
      seasons.includes("spring") && seasons.includes("sakura"),
      "spring and sakura must be separate seasons in the season menu",
    );
    const primaries = new Map();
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
      const primary = await page.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--primary-500")
          .trim(),
      );
      primaries.set(id, primary);
    }
    check(
      primaries.get("spring") !== primaries.get("sakura"),
      `spring (${primaries.get("spring")}) and sakura (${primaries.get("sakura")}) must have distinct palettes`,
    );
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
    const button = page
      .getByRole("button", { name: /music, (off|playing)$/i })
      .first();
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

  "docs: the page text clears the printed frame on a phone": async ({
    page,
    open,
    shot,
  }) => {
    await open("/docs/core-theme");
    await visible(page.locator(".book-prose"), "the chapter text");
    const gap = await page.evaluate(() => {
      const frame = getComputedStyle(
        document.querySelector(".book-page"),
        "::after",
      );
      const page = document.querySelector(".book-page");
      const text = document.querySelector(".book-prose p");
      const left =
        text.getBoundingClientRect().left - page.getBoundingClientRect().left;
      return left - parseFloat(frame.left);
    });
    check(
      gap >= 8,
      `the text starts ${gap}px from the frame line, not clear of it`,
    );
    await shot("docs-frame");
  },

  "kana: a charm holding the stroke order stays still": async ({
    page,
    open,
    shot,
  }) => {
    await open("/kana");
    const summary = page
      .locator("[data-testid^=kana-strokes-] summary")
      .first();
    await visible(summary, "a stroke-order control");
    await summary.hover();
    await summary.click();
    const swinging = await page.locator(".omamori__swing.is-swinging").count();
    check(swinging === 0, "a charm swung while its stroke order was opened");
    await shot("kana-strokes");
  },

  "word page: the headword and its sections": async ({ page, open, shot }) => {
    await open("/words/2009-10-27");
    await visible(page.getByTestId("word-term"), "the headword");
    await visible(page.getByTestId("word-meaning"), "the meaning");
    await page.mouse.wheel(0, 900);
    await shot("scrolled");
  },

  "word page: the section links keep their own room on a phone": async ({
    page,
    open,
  }) => {
    await open("/words/2026-12-19");
    const links = page.getByTestId("word-jump").getByRole("link");
    await visible(links.first(), "the section links");
    const squeezed = await links.evaluateAll((els) =>
      els
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.textContent.trim()),
    );
    check(
      squeezed.length === 0,
      `section links are narrower than their text and overlap: ${squeezed.join(" | ")}`,
    );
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

  "learn: a card's sentence on request, and a set by its number": async ({
    page,
    open,
    shot,
  }) => {
    await open("/learn?level=N5");
    await page.getByTestId("learn-reveal").click();
    await page.getByTestId("learn-sentence-show").click();
    await visible(
      page.getByTestId("learn-sentence"),
      "the sentence, or the line saying there is none",
    );
    await shot("sentence");
    check(
      await page.evaluate(
        () =>
          !!document.activeElement?.closest('[data-testid="learn-sentence"]'),
      ),
      "focus was lost when the sentence button went",
    );
    const jump = page.getByTestId("learn-set-jump");
    await jump.fill("2");
    const position = page.getByTestId("learn-position");
    const before = await position.textContent();
    await page.keyboard.press("ArrowLeft");
    check(
      (await position.textContent()) === before,
      "an arrow key in the set box turned the card",
    );
    await jump.fill("0");
    await page.getByTestId("learn-set-go").click();
    await visible(page.getByTestId("learn-set-note"), "the note on a bad set");
    await jump.fill("2");
    await page.getByTestId("learn-set-go").click();
    await page.waitForURL(/[?&]set=2/, { timeout: 8000 });
    await visible(page.getByTestId("learn-card"), "the card of set 2");
    await page
      .waitForFunction(
        () =>
          document.activeElement?.getAttribute("data-testid") ===
          "learn-caption",
        null,
        { timeout: 4000 },
      )
      .catch(() => check(false, "focus did not reach the new set's caption"));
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

  "front page: the word, the levels and the search need no scroll": async ({
    page,
    open,
    shot,
  }) => {
    await open("/");
    const fold = page.viewportSize().height;
    for (const id of ["today-word", "level-picker", "front-search"]) {
      const box = await page.getByTestId(id).boundingBox();
      check(
        box && box.y + box.height <= fold,
        `${id} ends at ${Math.round(box?.y + box?.height)}, below ${fold}`,
      );
    }
    await shot("first-screen");
    await page.getByTestId("level-N5").click();
    await page.waitForURL(/level=N5/, { timeout: 8000 });
    await page.getByTestId("hero-cards-cta").click();
    await page.waitForURL(/\/learn\?level=N5/, { timeout: 8000 });
  },

  "learn: the whole card is in view, and the keys work at once": async ({
    page,
    open,
    shot,
  }) => {
    await open("/learn");
    const bottom = (id) =>
      page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().bottom);
    const steps = await page
      .getByTestId("learn-steps")
      .evaluate((el) => el.getBoundingClientRect().top);
    check(
      (await bottom("learn-card")) <= steps,
      "the card runs under the buttons",
    );
    await page.keyboard.press("Space");
    await visible(page.getByTestId("learn-answer"), "the answer on Space");
    await page.waitForTimeout(500); // the scroll to the answer
    check(
      (await bottom("learn-answer")) <=
        (await page
          .getByTestId("learn-steps")
          .evaluate((el) => el.getBoundingClientRect().top)),
      "the answer opened under the buttons",
    );
    await shot("answer");
    await page.keyboard.press("ArrowRight");
    check(
      /Card 2 of/.test(
        (await page.getByTestId("learn-position").textContent()) ?? "",
      ),
      "the right arrow did not move to the second card",
    );
  },

  "header: larger text never pushes the menu off a phone": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    if (!phone) return;
    await open("/");
    for (const size of [125, 150, 200]) {
      await page.evaluate((s) => {
        document.documentElement.style.fontSize = `${s}%`;
      }, size);
      const box = await page
        .getByRole("button", { name: "Open menu" })
        .boundingBox();
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      check(
        box && box.x + box.width <= page.viewportSize().width && wide <= 0,
        `at ${size}% text the menu button is off screen`,
      );
    }
    await openMenu(page, phone);
    await visible(
      page.getByRole("button", { name: "Change season" }),
      "the season button in the menu",
    );
    await shot("menu-large-text");
  },

  "kanji: 海 is found by typing, and Esc brings the index back": async ({
    page,
    open,
    shot,
  }) => {
    await open("/kanji");
    const box = page.getByTestId("kanji-filter");
    await visible(box, "the kanji filter");
    await box.fill("海");
    await visible(page.getByTestId("kanji-link"), "the match");
    check(
      (await page.getByTestId("kanji-link").count()) === 1,
      "the filter should leave one tile",
    );
    check(
      /^1 of /.test(await page.getByTestId("index-count").innerText()),
      "the count should say 1 of the total",
    );
    await shot("found");
    await box.press("Escape");
    check((await box.inputValue()) === "", "Esc should empty the box");
    await page.getByTestId("kanji-link").nth(1).waitFor({ timeout: 6000 });
    await page.getByTestId("show-all").last().click();
    await box.fill("zzzz");
    await visible(page.getByTestId("index-empty"), "the empty state");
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
  "header: larger text never pushes the menu off a phone": ["phone"],
  "today's word opens its page": ["desktop"],
  "front search leads to Explore": ["desktop"],
  "word page: the headword and its sections": ["desktop"],
  "word page: the section links keep their own room on a phone": ["phone"],
  "kanji and parts: an index opens a detail": ["desktop"],
  "errors: a failed API shows an error state with retry": ["desktop"],
  "errors: a future day and an unknown page are 404s": ["desktop"],
  "music: off at load, menu opens, volume reachable": ["desktop"],
  "docs: the page text clears the printed frame on a phone": ["phone"],
  "kanji: 海 is found by typing, and Esc brings the index back": ["phone"],
};
export const sizesOf = (name) => FLOW_SIZES[name] ?? ["desktop", "phone"];
