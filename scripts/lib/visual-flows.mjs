/**
 * The playtests `pnpm visual` runs: short scripted visits that use the app the
 * way a reader does and check what happened (the URL, a stored choice, the
 * class on <html>, a control that should show or hide). A flow is
 * `async ({ page, open, phone, shot }) => void` and throws on a failed
 * expectation; `shot(name)` saves a screenshot to look at.
 *
 * Selectors are the `data-testid`s and ARIA labels the e2e tests use, so a
 * renamed control fails here and there together. The seasons are read from the
 * season menu itself, the sections from `shared/nav.ts`.
 */
import { answerBy, askBy, stubReviews } from "../../e2e/review-stub.ts";
import { ERROR_COPY } from "../../shared/error-copy.ts";
import { EXPLORE_PAGE_SIZE } from "../../shared/limits.ts";
import { NAV_SECTIONS, PROGRESS_VIEWS } from "../../shared/nav.ts";
import { STORAGE_KEYS } from "../../shared/storage-keys.ts";
import { EXPLORE_SORT_IDS } from "../../shared/word-labels.ts";
import { auditPage } from "./visual-audit.mjs";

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

/** Runs the page sweep's checks where a flow has got to, for a page the sweep
 *  cannot reach by its address alone. */
const audited = async (page, phone, what) => {
  const errors = (await page.evaluate(auditPage, { phone })).filter(
    (f) => f.level === "error",
  );
  check(!errors.length, `${what}: ${JSON.stringify(errors[0])}`);
};

/** Sets the reader's text size, and says what then runs past the screen. */
const atTextSize = async (page, percent) => {
  await page.evaluate((s) => {
    document.documentElement.style.fontSize = `${s}%`;
  }, percent);
  await page.waitForTimeout(150);
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
};

/** Opens the phone menu when the nav lives in it. */
const openMenu = async (page, phone) => {
  if (!phone) return;
  await page.getByRole("button", { name: "Open menu" }).click();
  await visible(
    page.getByRole("navigation", { name: "Main menu" }),
    "phone menu",
  );
};

/** Unfolds the rows that set how the cards ask, which a phone folds. */
const openCardOptions = async (page, phone) => {
  const toggle = page.getByTestId("learn-options");
  check(
    (await toggle.isVisible()) === phone,
    "the card options fold on a phone, and only there",
  );
  if (!phone) return;
  check(
    !(await page.getByTestId("learn-styles").isVisible()),
    "the card options start open on a phone",
  );
  await toggle.click();
  await visible(page.getByTestId("learn-styles"), "the card options");
};

/** Opens a word near the end of Explore's list and comes back: how many words
 *  the list held, which Back must show again, and where it landed. */
const openWordAndBack = async (page) => {
  const words = page.getByTestId("explore-word");
  const shown = await words.count();
  await words.nth(shown - 3).scrollIntoViewIfNeeded();
  await words.nth(shown - 3).click();
  await page.waitForURL(/\/words\//, { timeout: 8000 });
  await page.goBack();
  await page.waitForFunction(
    (n) => document.querySelectorAll("[data-testid=explore-word]").length === n,
    shown,
    { timeout: 8000 },
  );
  return { shown, y: await page.evaluate(() => window.scrollY) };
};

/** Has a card that asks for a reading in tiles only turned and says it was known,
 *  in place of putting the reading together. False when the card on top, a word
 *  known for a while, is asked with choices today. */
async function gradeTiles(page) {
  const tiles = page.getByTestId("quiz-tiles");
  await tiles.or(page.getByTestId("quiz-choices")).waitFor();
  if (!(await tiles.count())) return false;
  const position = page.getByTestId("learn-position");
  const was = await position.textContent();
  await answerBy(page, "flip");
  await page.getByTestId("learn-reveal").click();
  await page.getByTestId("review-good").click();
  await page.waitForFunction(
    (before) =>
      document.querySelector("[data-testid=learn-position]")?.textContent !==
      before,
    was,
  );
  // The set's last card leaves no options behind it.
  if (await page.getByTestId("learn-card").count())
    await answerBy(page, "choose");
  return true;
}

export const flows = {
  "navigate every section": async ({ page, open, phone, shot }) => {
    await open("/");
    for (const s of NAV_SECTIONS) {
      await openMenu(page, phone);
      const nav = page.getByRole("navigation", {
        name: phone ? "Main menu" : "Main",
      });
      await nav
        // From the start: a summary may name another section.
        .getByRole("link", { name: new RegExp(`^${s.label}\\b`) })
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
    const count = page.getByTestId("explore-count");
    const all = (await count.textContent())?.trim();
    await input.fill("みず");
    await page.waitForURL((u) => u.searchParams.get("q") === "みず", {
      timeout: 6000,
    });
    await page.waitForFunction(
      (was) => {
        const now = document
          .querySelector("[data-testid=explore-count]")
          ?.textContent?.trim();
        return now && now !== was && /words? of/.test(now);
      },
      all,
      { timeout: 6000 },
    );
    check(
      (await page.getByTestId("explore-word").first().textContent())?.includes(
        "みず",
      ),
      "the first result for みず is not read みず",
    );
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
    await page.waitForFunction(
      (first) =>
        document.querySelectorAll("[data-testid=explore-word]").length > first,
      EXPLORE_PAGE_SIZE,
      { timeout: 6000 },
    );
    const { shown, y } = await openWordAndBack(page);
    check(y > 500, `Back landed at the top (scrollY ${y}) with ${shown} cards`);
    await shot("after-back");
  },

  "kanji and words: Back lands where the reader was": async ({
    page,
    open,
    shot,
  }) => {
    // An index with a list opened, and a detail page: neither may come back
    // short and send the reader to the top.
    for (const [path, link, first] of [
      ["/kanji", "main a[href^='/kanji/']", "main button:has-text('Show all')"],
      [`/kanji/${encodeURIComponent("日")}`, "main a[href^='/words/']", null],
    ]) {
      await open(path);
      if (first) {
        await page.locator(first).first().click();
        // A jump link makes a history entry of its own.
        await page.locator("main a[href='#once-heading']").first().click();
        await page.waitForURL(/#once-heading$/);
      }
      const links = page.locator(link);
      await visible(links, `the links of ${path}`);
      const at = Math.min((await links.count()) - 1, 300);
      await links.nth(at).scrollIntoViewIfNeeded();
      const before = await page.evaluate(() => window.scrollY);
      check(before > 500, `${path} is too short to tell`);
      const from = new URL(page.url()).pathname;
      await links.nth(at).click();
      await page.waitForURL((u) => u.pathname !== from, { timeout: 8000 });
      await visible(page.locator("main h1, main h2"), "the page opened");
      await page.goBack();
      await visible(page.locator(link), `the links of ${path}, on Back`);
      await page
        .waitForFunction((y) => Math.abs(window.scrollY - y) < 200, before, {
          timeout: 3000,
        })
        .catch(async () => {
          const y = await page.evaluate(() => window.scrollY);
          check(false, `Back to ${path} landed at ${y}, not ${before}`);
        });
    }
    await shot("back-in-place");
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
    const { y } = await openWordAndBack(page);
    const url = page.url();
    check(
      url.includes("level=N3") && url.includes(`sort=${sortId}`),
      `Back lost a filter: ${url}`,
    );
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
    const slider = page.locator("[data-bgm-volume]");
    const before = Number(await slider.inputValue());
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    check(
      Number(await slider.inputValue()) === before - 1,
      "the volume slider does not answer the arrow keys",
    );
  },

  "docs: the page text clears the stitched line on a phone": async ({
    page,
    open,
    shot,
  }) => {
    await open("/docs/core-theme");
    await visible(page.locator(".book-prose"), "the chapter text");
    const gap = await page.evaluate(() => {
      const frame = getComputedStyle(
        document.querySelector(".book-page"),
        "::before",
      );
      const page = document.querySelector(".book-page");
      const text = document.querySelector(".book-prose p");
      const left =
        text.getBoundingClientRect().left - page.getBoundingClientRect().left;
      return left - parseFloat(frame.left);
    });
    check(
      gap >= 8,
      `the text starts ${gap}px from the stitch, not clear of it`,
    );
    await shot("docs-frame");
  },

  "jump bar: once it sticks, the page never shows through it": async ({
    page,
    open,
    shot,
  }) => {
    for (const path of [
      "/words/2009-10-27",
      "/patterns",
      "/parts",
      "/kanji",
      "/kana",
    ]) {
      await open(path);
      const bar = page.locator(".paper-bar").first();
      await visible(bar, `the jump bar of ${path}`);
      await bar.evaluate((el) => {
        const top = parseFloat(getComputedStyle(el).top);
        scrollBy(0, el.getBoundingClientRect().top - top + 400);
      });
      const alpha = await bar.evaluate((el) => {
        const c = document.createElement("canvas").getContext("2d");
        c.fillStyle = getComputedStyle(el).backgroundColor;
        c.fillRect(0, 0, 1, 1);
        return c.getImageData(0, 0, 1, 1).data[3] / 255;
      });
      check(alpha >= 0.9, `${path}: the bar's paper is only ${alpha} opaque`);
      await page.waitForTimeout(150);
      await shot(`stuck-${path.split("/")[1]}`);
    }
  },

  "charms: a tapped tile stays put on a touch screen": async ({
    page,
    open,
    phone,
  }) => {
    if (!phone) return;
    await open("/explore");
    const tile = page.getByTestId("explore-word").first();
    await visible(tile, "a result");
    // A touch screen keeps :hover on the last thing tapped.
    await tile.hover();
    await page.waitForTimeout(300);
    const lift = await tile.evaluate((el) => getComputedStyle(el).translate);
    check(lift === "none", `the tile moves under the finger (${lift})`);
  },

  "charms: cards, tiles and fields share the omamori surface": async ({
    page,
    open,
    shot,
  }) => {
    /** The rim, the paper and anything that would cut a focus ring off. */
    const look = (loc) =>
      loc.first().evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          charm: el.classList.contains("charm"),
          rim: parseFloat(s.borderTopWidth),
          woven: s.backgroundImage.includes("gradient"),
          clipped: s.clipPath !== "none" || s.overflow !== "visible",
          radius: parseFloat(s.borderTopLeftRadius),
          cord: el.querySelector(":scope > .charm-cord") !== null,
        };
      });
    const wide = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
    const isCharm = (got, what, minRim) => {
      check(got.charm && got.woven, `${what} is not an omamori charm`);
      check(got.rim >= minRim, `${what} has a ${got.rim}px rim`);
      check(!got.clipped, `${what} would cut its focus ring off`);
    };

    await open("/");
    await visible(page.getByTestId("today-term"), "today's word");
    const today = await look(page.getByTestId("today-word"));
    isCharm(today, "today's word", 6);
    check(today.cord, "today's word does not hang from its cord");
    // The cord hangs in the gap: it never covers the level picker above.
    const [cordTop, pickerBottom] = await page.evaluate(() => [
      document
        .querySelector("[data-testid=today-word] > .charm-cord")
        .getBoundingClientRect().top,
      document
        .querySelector("[data-testid=level-picker]")
        .getBoundingClientRect().bottom,
    ]);
    check(cordTop >= pickerBottom, "the cord overlaps the level picker");
    isCharm(
      await look(page.getByTestId("site-map").locator(".u-page-card")),
      "a site map card",
      4,
    );
    check(
      (await look(page.getByTestId("front-search-input"))).radius > 0,
      "the search field is a plain rectangle",
    );
    check(!(await wide()), "the front page scrolls sideways");
    await shot("front");

    await open("/explore");
    await visible(page.getByTestId("explore-word"), "the word list");
    isCharm(await look(page.getByTestId("explore-word")), "a result tile", 2);
    check(
      (await look(page.getByTestId("explore-sort"))).radius > 0,
      "the sort menu is a plain rectangle",
    );

    await open("/kana");
    isCharm(
      await look(page.getByTestId("kana-chart").locator("a")),
      "a kana chart cell",
      2,
    );
    check(!(await wide()), "the kana page scrolls sideways");

    await open("/patterns");
    isCharm(
      await look(page.getByTestId("pattern-totals").locator(":scope > div")),
      "a pattern count",
      2,
    );

    await open("/learn");
    await visible(page.getByTestId("learn-card"), "the flashcard");
    const card = await look(page.getByTestId("learn-card"));
    isCharm(card, "the flashcard", 6);
    check(card.cord, "the flashcard does not hang from its cord");
    await shot("flashcard");

    // The docs: the page, its contents, and what a chapter holds.
    await open("/docs/architecture");
    const bookPage = await look(page.locator(".book-page"));
    isCharm(bookPage, "a docs page", 6);
    check(bookPage.cord, "a docs page does not hang from its cord");
    const plain = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".book-prose :is(table, pre, .note, .doc-figure svg)",
        ),
        ...document.querySelectorAll(".docs-contents, .book-prev, .book-next"),
      ]
        .filter((el) => {
          const box = el.closest(".charm");
          return !box || box.matches(".book-page");
        })
        .map((el) => el.className || el.tagName),
    );
    check(!plain.length, `not on a charm of their own: ${plain.join(", ")}`);
    check(!(await wide()), "a docs page scrolls sideways");
    const wrap = page.locator(".table-wrap").first();
    const table = await wrap.evaluate((el) => {
      el.scrollLeft = 40;
      return {
        fits: el.scrollWidth <= el.clientWidth,
        moved: el.scrollLeft > 0,
        inside:
          el.getBoundingClientRect().right <=
          document.querySelector(".book-page").getBoundingClientRect().right,
      };
    });
    check(table.fits || table.moved, "a wide docs table does not scroll");
    check(table.inside, "a docs table runs past the page");
    await shot("docs");

    await open("/words/2009-10-27");
    const head = await look(page.locator("[data-testid=word-entry] .charm"));
    isCharm(head, "the head of a word page", 6);
    check(head.cord, "the head of a word page does not hang from its cord");
    await shot("word");
  },

  "kana: a charm holding the stroke order stays still": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await open("/kana");
    // A phone folds the rows of the guide.
    if (phone) await page.getByTestId("kana-row").first().click();
    const summary = page
      .locator("[data-testid^=kana-strokes-] summary")
      .first();
    await visible(summary, "a stroke-order control");
    await summary.hover();
    await summary.click();
    const swinging = await page.locator(".omamori__swing.is-swinging").count();
    check(swinging === 0, "a charm swung while its stroke order was opened");
    // The strokes are fetched as the list opens.
    await visible(
      page.locator("[data-testid^=kana-strokes-][open] svg"),
      "the strokes",
    );
    await shot("kana-strokes");
  },

  "word page: the headword and its sections": async ({ page, open, shot }) => {
    await open("/words/2009-10-27");
    await visible(page.getByTestId("word-term"), "the headword");
    await visible(page.getByTestId("word-meaning"), "the meaning");
    await page.mouse.wheel(0, 900);
    await shot("scrolled");
  },

  "word page: a rare kanji is drawn in the page's face": async ({
    page,
    open,
    shot,
  }) => {
    await open("/words/2018-01-13");
    // 瘍 is in the last, smallest font file.
    const word = page.locator("ruby", { hasText: "腫瘍" }).first();
    await visible(word, "the example with 腫瘍");
    await word.scrollIntoViewIfNeeded();
    await word.evaluate((el) => el.setAttribute("data-rare", ""));
    await page.evaluate(() => document.fonts.ready);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "[data-rare]",
    });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    await cdp.detach();
    await shot("rare-kanji");
    const other = fonts.filter((f) => !f.isCustomFont);
    check(
      fonts.length > 0 && !other.length,
      `腫瘍 is drawn in ${other.map((f) => f.familyName).join(", ") || "no font"}, not the page's face`,
    );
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

  "reviews: the kanji and the kana, one deck after another": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    const { saved } = await stubReviews(page, { count: 2 });
    await open("/learn?view=today&deck=kanji");
    await visible(page.getByTestId("learn-card"), "a kanji to review");
    // The height below is of a card asked the plain way.
    await askBy(page, "kanji");
    await audited(page, phone, "kanji, face down");
    await shot("kanji");
    if (phone) {
      await page.getByTestId("learn-options").click();
      await shot("kanji-options");
      await page.getByTestId("learn-options").click();
    }
    for (let i = 0; i < 2; i++) {
      await page.getByTestId("quiz-right").click();
      await visible(page.getByTestId("review-next"), "Next");
      if (!i) {
        await audited(page, phone, "kanji, answered");
        if (phone) {
          const size = page.viewportSize();
          await page.setViewportSize({ width: 390, height: 664 });
          const tall = await page
            .getByTestId("learn-card")
            .evaluate((el) => el.getBoundingClientRect().height);
          check(tall < 550, `an answered kanji is ${tall}px tall on a phone`);
          await page.setViewportSize(size);
        }
        await shot("kanji-answered");
      }
      await page.getByTestId("review-next").click();
    }
    await visible(page.getByTestId("review-done"), "the end of the kanji");
    await audited(page, phone, "kanji, done");
    await shot("kanji-done");
    await page.getByTestId("review-go-kana").click();
    await page.getByTestId("quiz-right").click();
    await visible(page.getByTestId("review-next"), "Next after a kana");
    await audited(page, phone, "kana, answered");
    await shot("kana-answered");
    check(
      saved.map((s) => s.deck).join() === "kanji,kanji,kana",
      `the answers went to ${saved.map((s) => s.deck).join()}`,
    );
  },

  "reviews: every way to ask, in each deck": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await stubReviews(page, { count: 3, sentences: true });
    for (const [deck, ways] of [
      ["word", ["alike", "tiles", "gap"]],
      ["kanji", ["alike", "reading", "gap"]],
      ["kana", ["sound", "alike", "pair"]],
    ]) {
      await open(`/learn?view=today&deck=${deck}`);
      await visible(page.getByTestId("learn-card"), `a ${deck} to review`);
      for (const way of ways) {
        if (phone) await page.getByTestId("learn-options").click();
        await page.getByTestId(`learn-way-${way}`).click();
        if (way === ways[0]) await shot(`${deck}-ways`);
        if (phone) await page.getByTestId("learn-options").click();
        const asked =
          way === "tiles"
            ? page.getByTestId("quiz-tiles")
            : page.getByTestId("quiz-right");
        await visible(asked, `${deck}, asked by ${way}`);
        await audited(page, phone, `${deck} by ${way}`);
        await shot(`${deck}-${way}`);
      }
      if (deck === "word") {
        if (phone) await page.getByTestId("learn-options").click();
        await page.getByTestId("learn-way-tiles").click();
        if (phone) await page.getByTestId("learn-options").click();
        await page.getByTestId("quiz-tile").first().click();
        await page.getByTestId("quiz-check").click();
      } else await page.getByTestId("quiz-right").click();
      await visible(page.getByTestId("review-next"), "Next");
      await audited(page, phone, `${deck}, answered`);
      await shot(`${deck}-answered`);
      await page.keyboard.press("Enter");
      await page.getByTestId("review-next").waitFor({ state: "hidden" });
    }
  },

  "reviews: turn a card, answer it, reach the end": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    const { saved } = await stubReviews(page, { count: 2 });
    await open("/learn?view=today&level=N5");
    await visible(page.getByTestId("learn-card"), "the first card");
    await answerBy(page, "flip");
    await audited(page, phone, "face down");
    await shot("front");
    await page.getByTestId("learn-reveal").click();
    const good = page.getByTestId("review-good");
    await visible(good, "the answers");
    await audited(page, phone, "turned");
    check(
      await good.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight;
      }),
      "the answers are off the screen once the card is turned",
    );
    await shot("turned");
    if (phone) {
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "200%"),
      );
      const over = await page.getByTestId("learn-steps").evaluate((el) => {
        const edge = el.getBoundingClientRect().right;
        return Math.max(
          ...[...el.children].map(
            (b) => b.getBoundingClientRect().right - edge,
          ),
        );
      });
      await shot("large-text");
      await page.evaluate(() => (document.documentElement.style.fontSize = ""));
      check(
        over <= 1,
        `larger text pushes the answers ${over}px past the card`,
      );
    }
    // A mis-tap can be taken back, and the card is asked again.
    const first = await page.getByTestId("learn-prompt").innerText();
    await page.getByTestId("review-again").click();
    const undo = page.getByTestId("review-undo");
    await visible(undo, "the way to undo");
    await audited(page, phone, "answered");
    await shot("undo");
    await undo.click();
    await undo.waitFor({ state: "detached" });
    check(
      (await page.getByTestId("learn-prompt").innerText()) === first,
      "the undone card is not asked again",
    );
    await page.getByTestId("learn-reveal").click();
    await good.click();
    await page.getByTestId("learn-reveal").click();
    await good.click();
    await visible(page.getByTestId("review-done"), "the end of the day");
    await page.getByTestId("learn-view-browse").click();
    await visible(page.getByTestId("learn-next"), "the free cards");
    await audited(page, phone, "browse");
    await shot("browse");
    await page.getByTestId("learn-view-today").click();
    await visible(page.getByTestId("review-done"), "the reviews again");
    check(saved.length === 2, `${saved.length} answers were saved, not 2`);
    await audited(page, phone, "done");
    await shot("done");
  },

  "reviews: a stranger gets the free cards, and a lost answer can be given again":
    async ({ page, open, phone, shot }) => {
      await open("/learn?view=today");
      await visible(page.getByTestId("learn-next"), "the free cards");
      check(
        (await page.getByTestId("learn-view-today").count()) === 0,
        "a stranger is offered the reviews",
      );
      const stub = await stubReviews(page, { count: 2 });
      await open("/learn?view=today");
      await answerBy(page, "flip");
      const prompt = page.getByTestId("learn-prompt");
      const first = await prompt.textContent();
      await page.getByTestId("learn-reveal").click();
      stub.fail = true;
      await page.getByTestId("review-good").click();
      await visible(page.getByTestId("review-not-saved"), "the warning");
      check(
        await page.getByTestId("review-not-saved").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        }),
        "the warning that an answer was not saved is off the screen",
      );
      check(
        (await prompt.textContent()) === first,
        "the card went though its answer was lost",
      );
      await audited(page, phone, "not saved");
      await shot("not-saved");
      await page.getByTestId("review-good").click();
      await page.getByTestId("review-not-saved").waitFor({ state: "detached" });
      // The warning goes as the answer is sent, a moment before it arrives.
      await page.waitForFunction(
        (word) =>
          document.querySelector('[data-testid="learn-prompt"]')
            ?.textContent !== word,
        first,
      );
      check(stub.saved.length === 1, "the answer was not saved once");
      stub.refused = true;
      await open("/learn?view=today");
      const note = page.getByTestId("review-trouble");
      await visible(note, "the refused key's note");
      check(
        /secret key/.test((await note.textContent()) ?? ""),
        "a refused key is not told apart from a database that is away",
      );
      await audited(page, phone, "refused key");
      await shot("refused-key");
    },

  "learn: choose, type and turn, for words and kana": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await open("/learn?level=N5");
    await visible(page.getByTestId("quiz-choices"), "the choices");
    await audited(page, phone, "word choices");
    await shot("word-choices");
    await page.getByTestId("quiz-wrong").first().click();
    await visible(page.getByTestId("learn-answer"), "the answer");
    await audited(page, phone, "a wrong choice");
    await shot("wrong-choice");
    await page.getByTestId("learn-view-kana").click();
    await visible(page.getByTestId("quiz-choices"), "the kana's choices");
    await shot("kana-choices");
    await page.keyboard.press("1");
    await visible(page.getByTestId("learn-answer"), "the kana's answer");
    await page.getByTestId("learn-next").click();
    await openCardOptions(page, phone);
    await page.getByTestId("learn-style-type").click();
    const box = page.getByTestId("quiz-typed");
    await box.fill("i");
    await box.press("Enter");
    check(
      /Right/.test(
        (await page.getByTestId("quiz-verdict").textContent()) ?? "",
      ),
      "the right sound was not taken",
    );
    await audited(page, phone, "typed");
    await shot("kana-typed");
    await page.getByTestId("learn-next").click();
    check(
      await box.evaluate((el) => el === document.activeElement),
      "the box lost focus on the next card",
    );
    await page.getByTestId("learn-style-flip").click();
    check((await box.count()) === 0, "a card to turn still asks for typing");
  },

  "progress: the header button leads to what the reviews add up to": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await stubReviews(page, { count: 2 });
    await open("/learn?view=today");
    await visible(page.getByTestId("learn-card"), "the first card");
    if (phone) await page.getByTestId("learn-progress-link").click();
    else await page.getByTestId("progress-button").click();
    await visible(page.getByTestId("progress"), "the progress");
    await visible(page.getByTestId("progress-overview"), "the overview cards");
    await visible(page.getByTestId("progress-next"), "the next step");
    await audited(page, phone, "progress");
    await shot("progress");
    await page.getByTestId("progress-due").scrollIntoViewIfNeeded();
    await shot("progress-lower");
    await page.getByTestId("progress-tab-kanji").click();
    await visible(
      page.getByTestId("progress-kanji"),
      "filtered kanji progress",
    );
    await audited(page, phone, "progress kanji tab");
    await shot("progress-kanji");
    await page.getByTestId("progress-tab-kana").click();
    await visible(page.getByTestId("progress-kana"), "filtered kana progress");
    await audited(page, phone, "progress kana tab");
    await shot("progress-kana");
    await page.getByTestId("progress-practice").scrollIntoViewIfNeeded();
    await shot("progress-kana-practice");
  },

  "practice: the free cards save the owner's answers, and say when one was not":
    async ({ page, open, phone, shot }) => {
      const stub = await stubReviews(page, { count: 2 });
      await open("/learn?view=today");
      await visible(page.getByTestId("learn-card"), "the first card");
      await page.getByTestId("learn-view-kanji").click();
      await visible(page.getByTestId("practice-saving"), "what is saved");
      await page.getByTestId("learn-reveal").click();
      const grade = page.getByTestId("practice-grade");
      await visible(grade, "the question whether it was known");
      await audited(page, phone, "a turned kanji card");
      await shot("practice-kanji");
      stub.fail = true;
      await page.getByTestId("practice-good").click();
      const lost = page.getByTestId("practice-not-saved");
      await visible(lost, "the note that an answer was not saved");
      await audited(page, phone, "an unsaved practice answer");
      await lost.scrollIntoViewIfNeeded();
      await shot("practice-not-saved");
      await page.getByTestId("practice-retry").click();
      await lost.waitFor({ state: "detached", timeout: 6000 });
      // The note goes as the answer is sent, a moment before it arrives.
      for (let i = 0; i < 20 && !stub.practised.length; i++)
        await page.waitForTimeout(50);
      check(stub.practised.length === 1, "the answer was not saved once");
      await page.getByTestId("learn-view-browse").click();
      await page.getByTestId("learn-reveal").click();
      await visible(page.getByTestId("learn-answer"), "the answer shown");
      check(!(await grade.count()), "a question shown asks if it was known");
      await audited(page, phone, "an answer shown, not given");
      await shot("practice-shown");
      await page.getByTestId("learn-next").click();
      await answerBy(page, "flip");
      await page.getByTestId("learn-reveal").click();
      await visible(grade, "the question under a word");
      await shot("practice-word");
    },

  "progress: a page left open counts again, and says when it could not":
    async ({ page, open, phone, shot }) => {
      await stubReviews(page, { count: 2 });
      await open("/learn?view=today");
      await visible(page.getByTestId("learn-card"), "the first card");
      await page
        .getByTestId(phone ? "learn-progress-link" : "progress-button")
        .click();
      const recent = page.getByTestId("progress-recent");
      await visible(recent, "the last days");
      const comeBack = () =>
        page.evaluate(() =>
          document.dispatchEvent(new Event("visibilitychange")),
        );
      await page.route("**/api/review/progress", (route) => route.abort());
      await comeBack();
      const stale = page.getByTestId("progress-stale");
      await visible(stale, "the note that the numbers may be behind");
      check(await recent.isVisible(), "a failed recount took the numbers away");
      await audited(page, phone, "progress, stale");
      await shot("progress-stale");
      if (phone) {
        await page.evaluate(
          () => (document.documentElement.style.fontSize = "200%"),
        );
        const spilt = await recent
          .locator("> *")
          .evaluateAll((els) =>
            els
              .filter((el) => el.scrollWidth > el.clientWidth + 1)
              .map((el) => el.textContent.trim()),
          );
        await shot("progress-large-text");
        await page.evaluate(
          () => (document.documentElement.style.fontSize = ""),
        );
        check(!spilt.length, `larger text spills out of ${spilt.join(", ")}`);
      }
      await page.unroute("**/api/review/progress");
      await stale.getByRole("button").click();
      await stale.waitFor({ state: "detached", timeout: 6000 });
    },

  "progress: a view is an address, and its chart reads by key and by finger":
    async ({ page, open, phone, shot }) => {
      const loads = [];
      page.on("request", (r) => {
        if (r.url().endsWith("/api/review/progress")) loads.push(r.url());
      });
      await stubReviews(page, { count: 2 });
      // By way of the reviews: the server under test has none set up, so the
      // page opened by its address says it is closed.
      await open("/learn?view=today");
      await visible(page.getByTestId("learn-card"), "the first card");
      await page
        .getByTestId(phone ? "learn-progress-link" : "progress-button")
        .click();
      await page.getByTestId("progress-tab-words").click();
      const { to } = PROGRESS_VIEWS.find((v) => v.id === "words");
      await page.waitForURL((u) => u.pathname + u.search === to);
      const chart = page.getByTestId("progress-chart");
      await visible(chart, "the daily chart");
      await page.goBack();
      await visible(page.getByTestId("progress-overview"), "All, on Back");
      await page.goForward();
      await visible(chart, "the daily chart, on Forward");
      await audited(page, phone, "progress words view");
      check(
        await chart.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        "the chart's days do not fit its width",
      );
      const day = page.getByTestId("progress-day");
      const said = async () => (await day.textContent())?.trim() ?? "";
      await chart.focus();
      await page.keyboard.press("Home");
      const first = await said();
      check(
        !/^Today/.test(first),
        `Home did not reach the first day: ${first}`,
      );
      await page.keyboard.press("End");
      check(/^Today/.test(await said()), "End did not reach today");
      const box = await chart.boundingBox();
      const at = [box.x + 2, box.y + box.height / 2];
      if (phone) await page.touchscreen.tap(...at);
      else await page.mouse.move(...at);
      check((await said()) === first, "the chart did not follow the pointer");
      if (phone) {
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, x, y) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x, y }],
          });
        // The chart ends its view: leave the page room to scroll down.
        await page.evaluate(() => scrollBy(0, -200));
        const from = await page.evaluate(() => scrollY);
        const now = await chart.boundingBox();
        const x = now.x + now.width / 2;
        const y = now.y + now.height / 2;
        await touch("touchStart", x, y);
        for (let i = 1; i <= 10; i++) {
          await touch("touchMove", x, y - i * 15);
          await page.waitForTimeout(20);
        }
        await touch("touchEnd");
        check(
          (await page.evaluate(() => scrollY)) > from,
          "a finger on the chart did not scroll the page",
        );
        check(
          (await said()) === first,
          "scrolling the page from the chart picked a day",
        );
        await chart.scrollIntoViewIfNeeded();
      }
      await shot("progress-chart");
      if (phone) {
        const size = page.viewportSize();
        await page.setViewportSize({ width: 320, height: size.height });
        const table = page.getByTestId("progress-levels");
        check(
          await table.evaluate((box) => box.scrollWidth <= box.clientWidth),
          "the table of levels is wider than its box at 320px",
        );
        await table.scrollIntoViewIfNeeded();
        await shot("levels-narrow");
        await page.setViewportSize(size);
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "200%";
          scrollTo(0, 0);
        });
        const spilt = await page
          .locator(
            "[data-testid=progress-tabs] > *, [data-testid=progress-totals] > *",
          )
          .evaluateAll((els) =>
            els
              .filter((el) => el.scrollWidth > el.clientWidth + 1)
              .map((el) => el.textContent.trim()),
          );
        await shot("large-text");
        await page.evaluate(
          () => (document.documentElement.style.fontSize = ""),
        );
        check(!spilt.length, `larger text spills out of ${spilt.join(", ")}`);
      }
      await page.evaluate(() => scrollTo(0, 60));
      const before = await page.evaluate(() => scrollY);
      await page.getByTestId("progress-tab-all").evaluate((el) => el.click());
      await visible(page.getByTestId("progress-overview"), "the overview");
      check(
        (await page.evaluate(() => scrollY)) === before,
        "changing the view moved the page",
      );
      check(loads.length === 1, `the numbers were read ${loads.length} times`);
    },

  "reviews: “Mixed” asks the words in different ways": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await stubReviews(page, { count: 8, sentences: true });
    await open("/learn?view=today");
    const shown = new Set();
    for (let i = 0; i < 8; i++) {
      const tiles = page.getByTestId("quiz-tiles");
      await visible(
        page.getByTestId("quiz-choices").or(tiles),
        "the choices or the tiles",
      );
      const gap = page.getByTestId("sentence-gap");
      const side = (await gap.count())
        ? "gap"
        : await page
            .getByTestId("learn-card")
            .locator(".kicker")
            .first()
            .textContent();
      const first = !shown.has(side);
      shown.add(side);
      const slug = side
        .trim()
        .toLowerCase()
        .replace(/[^a-z]+/g, "-");
      if (first) await shot(`mixed-${slug}`);
      if (phone)
        check(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `the card (${slug}) is wider than the phone`,
        );
      if (await gradeTiles(page)) continue;
      await page.getByTestId("quiz-right").click();
      await visible(page.getByTestId("review-next"), "Next");
      check(!(await gap.count()), "the gap stays open after the answer");
      if (first && side === "gap") await shot("mixed-gap-answer");
      await page.getByTestId("review-next").click();
    }
    await visible(page.getByTestId("review-done"), "the end of the set");
    check(shown.size > 1, "every word was asked the same way");
  },

  "reviews: keys work the control in focus, and the end says what to do next":
    async ({ page, open, phone, shot }) => {
      await stubReviews(page, { count: 2 });
      await open("/learn?view=today");
      await askBy(page, "term");
      await visible(page.getByTestId("quiz-choices"), "the choices");
      const prompt = page.getByTestId("learn-prompt");
      const first = await prompt.textContent();
      await page.getByTestId("learn-reveal").focus();
      // The right one: a miss opens the sentence by itself.
      const at = await page
        .getByTestId("quiz-choices")
        .getByRole("button")
        .evaluateAll((all) =>
          all.findIndex((c) => c.dataset.testid === "quiz-right"),
        );
      await page.keyboard.press(String(at + 1));
      await visible(page.getByTestId("review-next"), "Next");
      const sentence = page.getByTestId("learn-sentence-show");
      await sentence.focus();
      await page.keyboard.press("Enter");
      await visible(page.getByTestId("learn-sentence"), "the sentence");
      check(
        (await prompt.textContent()) === first,
        "Enter on “Show a sentence” moved to the next card",
      );
      await page.getByTestId("review-next").focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(
        (was) =>
          document.querySelector("[data-testid=learn-prompt]")?.textContent !==
          was,
        first,
      );
      check(
        /Card 2 of/.test(
          (await page.getByTestId("learn-position").textContent()) ?? "",
        ),
        "Enter on Next moved by more than one card",
      );
      // Right answers from here on; a missed word comes round once more.
      const done = page.getByTestId("review-done");
      for (let i = 0; i < 4 && !(await done.count()); i++) {
        await page.getByTestId("quiz-right").click();
        await page.getByTestId("review-next").click();
        await page.waitForTimeout(300);
      }
      await visible(done, "the end of the session");
      check(
        /You answered \d+ cards/.test((await done.textContent()) ?? ""),
        "the end does not say how many cards were answered",
      );
      await visible(
        page.getByTestId("review-done-practise"),
        "the free practice link",
      );
      await audited(page, phone, "finished");
      await shot("finished");
      check(
        (await page.getByTestId("learn-progress-link").count()) === 0,
        "the end offers the progress twice",
      );
    },

  "quick review: a few due cards by choices alone, then back to the day's":
    async ({ page, open, phone, shot }) => {
      await stubReviews(page, { count: 3, later: 4 });
      await open("/learn?view=today");
      await visible(page.getByTestId("learn-card"), "a word to review");
      await shot("quick-offer");
      await page.getByTestId("review-quick").click();
      await visible(page.getByTestId("quick-note"), "what a quick review is");
      await visible(page.getByTestId("learn-card"), "a card to answer");
      await audited(page, phone, "quick review");
      await shot("quick-card");
      const done = page.getByTestId("review-done");
      for (let i = 0; i < 4 && !(await done.count()); i++) {
        await page.getByTestId("quiz-right").click();
        await page.getByTestId("review-next").click();
        await page.waitForTimeout(300);
      }
      await visible(page.getByTestId("review-back"), "the quick review's end");
      await audited(page, phone, "quick review, finished");
      await shot("quick-finished");
      await page.getByTestId("review-back").click();
      await visible(page.getByTestId("review-quick"), "the day's reviews");
    },

  "streak: a good set meets the goal, then a revision and the progress page":
    async ({ page, open, phone, shot }) => {
      await stubReviews(page, { count: 3 });
      await open("/learn?view=today");
      await askBy(page, "term");
      const strip = page.getByTestId("streak-strip");
      await visible(strip, "the streak");
      await shot("streak-start");
      for (let i = 0; i < 3; i++) {
        await page.getByTestId("quiz-right").click();
        await visible(page.getByTestId("review-next"), "Next");
        if (i === 2) {
          await visible(page.getByTestId("review-run"), "the run");
          await shot("streak-run");
        }
        await page.getByTestId("review-next").click();
      }
      await visible(page.getByTestId("hanamaru"), "the flower");
      check(
        /Goal met/.test((await strip.textContent()) ?? ""),
        "three more answers did not meet the goal",
      );
      check(
        /0 left today/.test(
          (await page.getByTestId("today-decks-word").textContent()) ?? "",
        ),
        "the deck still counts cards that were answered",
      );
      await page.waitForTimeout(1400);
      await audited(page, phone, "goal met");
      await shot("streak-goal");
      await page.getByTestId("review-revise").click();
      await visible(page.getByTestId("revise-note"), "what a revision is");
      await visible(page.getByTestId("learn-card"), "a card to revise");
      await audited(page, phone, "revision");
      await shot("streak-revision");
      for (let i = 0; i < 2; i++) {
        if (await gradeTiles(page)) continue;
        await page.getByTestId("quiz-right").click();
        await page.getByTestId("review-next").click();
      }
      await visible(page.getByTestId("review-back"), "the revision's end");
      await page.getByTestId("review-done-progress").click();
      await visible(page.getByTestId("progress-streak"), "the streak card");
      await audited(page, phone, "progress streak");
      await shot("streak-progress");
      await page.getByTestId("progress-path").scrollIntoViewIfNeeded();
      await shot("streak-path");
      await page.getByTestId("progress-stamps").scrollIntoViewIfNeeded();
      await shot("streak-stamps");
    },

  "reviews: a new word is shown before it is asked, and a miss is explained":
    async ({ page, open, phone, shot }) => {
      const { saved } = await stubReviews(page, { count: 2, fresh: 2 });
      await open("/learn?view=today");
      await askBy(page, "term");
      await visible(page.getByTestId("review-learn"), "Got it");
      await page
        .getByTestId("learn-sentence")
        .locator("[lang=ja]")
        .first()
        .waitFor();
      check(
        !(await page.getByTestId("quiz-choices").count()),
        "a new word was asked before it was shown",
      );
      await shot("learn-new-word");
      // Clear of the bar of buttons that stays on screen.
      const toFoot = () =>
        page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await toFoot();
      await audited(page, phone, "new word");
      await page.getByTestId("review-learn").click();
      await page.getByTestId("review-known").click();
      check(!saved.length, "a word only looked at was saved");
      await page.getByTestId("quiz-wrong").first().click();
      await visible(page.getByTestId("quiz-picked"), "what the pick was");
      await page
        .getByTestId("learn-sentence")
        .locator("[lang=ja]")
        .first()
        .waitFor();
      await shot("learn-miss");
      await toFoot();
      await audited(page, phone, "explained miss");
      await page.getByTestId("review-next").click();
      for (let i = 0; i < 2; i++) {
        await page.getByTestId("quiz-right").click();
        if (i) {
          check(
            /Last time you picked/.test(
              (await page.getByTestId("quiz-picked").textContent()) ?? "",
            ),
            "a word told apart does not name its mix-up",
          );
          await audited(page, phone, "told apart");
          await shot("learn-told-apart");
        }
        await page.getByTestId("review-next").click();
      }
      await visible(page.getByTestId("review-missed"), "the missed words");
      await visible(page.getByTestId("review-mix-up"), "the mix-up, named");
      await audited(page, phone, "missed words");
      await shot("learn-missed-list");
    },

  "reviews: unreachable, they offer another try and a sign-in": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await page.route(/\/api\/review(?:[/?]|$)/, (route) => route.abort());
    await open("/learn?view=today");
    await visible(page.getByTestId("review-sign-in"), "the sign-in link");
    await audited(page, phone, "unreachable");
    await shot("unreachable");
    await page.unroute(/\/api\/review(?:[/?]|$)/);
    await stubReviews(page, { count: 2 });
    await page.getByTestId("review-retry").click();
    await visible(page.getByTestId("learn-card"), "the reviews, tried again");
    await page.route("**/api/review/progress", (route) => route.abort());
    await page
      .getByTestId(phone ? "learn-progress-link" : "progress-button")
      .click();
    await visible(page.getByTestId("review-trouble"), "the progress's trouble");
    await page.unroute("**/api/review/progress");
    await page.getByTestId("review-retry").click();
    const progress = page.getByTestId("progress");
    await visible(progress, "the progress, tried again");
    check(
      await progress.evaluate((el) => el === document.activeElement),
      "focus was lost when “Try again” went",
    );
    await shot("progress-retried");
  },

  "learn: kanji flashcards show grades, reveal details, and link to kanji page":
    async ({ page, open, phone, shot }) => {
      const res = await open("/learn?view=kanji");
      check(res?.status() === 200, `the kanji cards answered ${res?.status()}`);
      await visible(page.getByTestId("learn-card"), "the first kanji card");
      if (phone) await page.getByTestId("learn-options").click();
      await visible(page.getByTestId("kanji-grades"), "the grade filter");
      await audited(page, phone, "kanji flashcards");
      await page.getByTestId("learn-reveal").click();
      await visible(
        page.getByTestId("kanji-answer-meaning"),
        "the kanji meanings",
      );
      await visible(page.getByTestId("kanji-open-page"), "the kanji page link");
      check(
        await page
          .getByTestId("learn-answer")
          .evaluate((dl) => [...dl.children].every((c) => c.tagName === "DIV")),
        "the kanji answer's list holds more than its groups",
      );
      check(
        !/Number keys/.test(
          (await page.getByTestId("learn-help").textContent()) ?? "",
        ),
        "the kanji cards, which offer no choices, name number keys",
      );
      await audited(page, phone, "kanji flashcard answer");
      await shot("kanji-answer");

      // The two ways that offer choices: kanji that look alike, and a shape.
      for (const mode of ["alike", "shape"]) {
        await page.getByTestId(`learn-mode-${mode}`).click();
        await visible(
          page.getByTestId("quiz-choices"),
          `the choices of the ${mode} cards`,
        );
        await audited(page, phone, `kanji cards, ${mode}`);
        await shot(`kanji-${mode}`);
        await page.getByTestId("quiz-wrong").first().click();
        await visible(
          page.getByTestId("kanji-answer-char"),
          `the answer of the ${mode} cards`,
        );
        check(
          / is /.test(
            (await page.getByTestId("quiz-picked").textContent()) ?? "",
          ),
          "a wrong kanji is not told apart from the right one",
        );
        await page.waitForTimeout(500); // the scroll to the answer
        await audited(page, phone, `kanji cards, ${mode} answered`);
        await shot(`kanji-${mode}-answer`);
      }
      await page.getByTestId("learn-mode-kanji").click();
      check(
        /Card 1 of/.test(
          (await page.getByTestId("learn-position").textContent()) ?? "",
        ),
        "the kanji deck did not start over after the shapes",
      );
      await page.getByTestId("learn-next").click();
      check(
        /Card 2 of/.test(
          (await page.getByTestId("learn-position").textContent()) ?? "",
        ),
        "next did not advance the kanji deck",
      );
      // One primary grade is a deck of its own, and its address holds it.
      await page
        .getByTestId("kanji-grades")
        .getByRole("link", { name: "Grade 1", exact: true })
        .click();
      await page.waitForURL(/grade=1$/, { timeout: 8000 });
      await page.reload();
      check(/grade=1$/.test(page.url()), "a reload lost the grade");
      await page.getByTestId("learn-reveal").click();
      await visible(page.getByTestId("kanji-answer-meaning"), "its answer");
      check(
        /Grade 1(?!\d)/.test(
          (await page.getByTestId("learn-answer").textContent()) ?? "",
        ),
        "the grade 1 deck deals another grade",
      );
      await shot("kanji-grade-1");
    },

  "learn: a word's level, turn a card, step, shuffle": async ({
    page,
    open,
    phone,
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
    await openCardOptions(page, phone);
    await page.getByTestId("learn-mode-meaning").click();
    await audited(page, phone, "the card options, open");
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
    await page.unroute("**/api/daily-word*");
    const retry = page.getByRole("button", { name: "Try Again" });
    await retry.focus();
    await page.keyboard.press("Enter");
    await visible(page.getByTestId("today-term"), "today's word, tried again");
    check(
      await page.evaluate(() => document.activeElement?.id === "main"),
      "focus was lost when “Try Again” went",
    );
  },

  "errors: a page that breaks gives way to a charm with a way home": async ({
    page,
    open,
    shot,
  }) => {
    await open("/kana");
    // No address makes the app fail on purpose, so the failure is handed to it.
    const secret = "/srv/app/secret.mjs";
    await page.evaluate((stack) => {
      window.useNuxtApp().payload.error = {
        statusCode: 500,
        message: stack,
        stack,
      };
    }, secret);
    await visible(
      page.getByRole("heading", { name: ERROR_COPY.heading }),
      "the error page",
    );
    check(
      !(await page.locator("body").innerText()).includes(secret),
      "the error's own message is shown",
    );
    await shot("page-error");
    await page.getByTestId("error-home").click();
    await visible(page.getByTestId("today-word"), "the front page");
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
    // A click on the word itself puts the focus on the page's content.
    await page.getByTestId("learn-card").click({ position: { x: 24, y: 60 } });
    await page.keyboard.press("ArrowRight");
    check(
      /Card 3 of/.test(
        (await page.getByTestId("learn-position").textContent()) ?? "",
      ),
      "the right arrow stopped working after a click on the card",
    );
  },

  "learn: a kanji's answer fits, and the next card is where the last one was":
    async ({ page, open, shot }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      await open("/learn?view=kanji");
      const box = (id) =>
        page.getByTestId(id).evaluate((el) => {
          const { top, height } = el.getBoundingClientRect();
          return { top: Math.round(top), height };
        });
      const tops = [];
      for (let i = 0; i < 3; i++) {
        await page.getByTestId("learn-reveal").click();
        await visible(
          page.getByTestId("kanji-open-page"),
          "the kanji's answer",
        );
        await page.waitForTimeout(500); // the scroll to the answer
        const { top, height } = await box("learn-answer");
        check(height < 320, `the answer is ${height}px tall on a phone`);
        const bar = await box("learn-steps");
        check(
          top + height <= bar.top,
          "the answer does not fit above the buttons on a phone",
        );
        if (!i) await shot("answer");
        await page.getByTestId("learn-next").click();
        await page.waitForTimeout(300);
        tops.push((await box("learn-card")).top);
      }
      check(
        tops[0] >= 0 && new Set(tops).size === 1,
        `the card wanders: its top is at ${tops.join(", ")}`,
      );
      await atTextSize(page, 200);
      await page.getByTestId("learn-reveal").click();
      await page.waitForTimeout(500);
      await page.getByTestId("learn-next").click();
      await page.waitForTimeout(300);
      const header = await page
        .locator(".u-header .header-bar")
        .evaluate((el) => el.getBoundingClientRect().bottom);
      const { top } = await box("learn-card");
      check(top >= header, `large text: the card starts under the header`);
    },

  "kana: a sound picked in the chart opens its row on a phone": async ({
    page,
    open,
  }) => {
    await open("/kana");
    const card = page.locator("#kana-ku");
    check(!(await card.isVisible()), "the rows start open on a phone");
    await page.locator('a[href$="#kana-ku"]').first().click();
    await visible(card, "the picked sound's card");
    await page.waitForTimeout(500);
    const top = await card.evaluate((el) => el.getBoundingClientRect().top);
    check(top >= 0 && top < 400, `the picked card is at ${top}px`);
    // Folded again, the same sound opens it again.
    await page.getByTestId("kana-row").nth(1).click();
    check(!(await card.isVisible()), "the row did not fold");
    await page.locator('a[href$="#kana-ku"]').first().click();
    await visible(card, "the same sound's card, picked again");
  },

  "learn: held sideways, a phone shows the card, not only its options": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    if (!phone) return;
    await page.setViewportSize({ width: 844, height: 390 });
    await open("/learn");
    await visible(page.getByTestId("learn-prompt"), "the card");
    const { bottom } = await page
      .getByTestId("learn-prompt")
      .evaluate((el) => el.getBoundingClientRect().toJSON());
    check(bottom <= 390, `the word ends at ${Math.round(bottom)}px of 390`);
    await shot("sideways");
    await page.getByTestId("learn-options").click();
    await visible(page.getByTestId("learn-styles"), "the card options");
  },

  "front page: once every word has had its day, it says they repeat": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await page.route("**/api/daily-word*", async (route) => {
      const response = await route.fetch();
      const { data, ...rest } = await response.json();
      return route.fulfill({
        json: { ...rest, data: { ...data, repeated: true } },
      });
    });
    // Reached from another page, so the browser asks for the word itself.
    await open("/kana");
    await page.locator('a[href="/"]').first().click();
    await visible(page.getByTestId("today-repeated"), "the notice");
    await visible(page.getByTestId("today-word"), "the word under it");
    await audited(page, phone, "repeated words");
    await shot("words-repeat");
  },

  "front page: left open past midnight, it turns to the new day": async ({
    page,
    open,
  }) => {
    await page.clock.install({ time: new Date("2026-06-01T14:50:00Z") });
    let asked = 0;
    await page.route("**/api/daily-word*", (route) => {
      asked += 1;
      return route.continue();
    });
    await open("/");
    const dateline = page.locator(".header-top");
    check(
      (await dateline.textContent())?.includes("June 1"),
      "the dateline does not follow Japan's date",
    );
    await page.clock.fastForward("20:00");
    await page.waitForFunction(
      () =>
        document.querySelector(".header-top")?.textContent?.includes("June 2"),
      null,
      { timeout: 4000 },
    );
    check(asked > 0, "the word was not asked for again on the new day");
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

  "header: held sideways, the menu scrolls to its last link": async ({
    page,
    open,
    phone,
    shot,
  }) => {
    await page.setViewportSize({ width: 734, height: 343 });
    await open("/");
    await openMenu(page, phone);
    const menu = page.getByTestId("header-menu");
    await menu.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const box = await menu.getByRole("link").last().boundingBox();
    check(
      box && box.y >= 0 && box.y + box.height <= 343,
      "the last link of the menu cannot be scrolled to",
    );
    await shot("menu-sideways");
    // A press on the page beside the bar puts it away.
    await page.locator(".header-bar").click({ position: { x: 300, y: 5 } });
    await menu.waitFor({ state: "detached", timeout: 3000 });
  },

  "larger text: no page runs past a phone's screen": async ({
    page,
    open,
    shot,
  }) => {
    for (const path of [
      "/explore",
      "/kana",
      "/words/2012-02-27",
      "/docs/api",
      "/patterns",
    ]) {
      await open(path);
      const over = await atTextSize(page, 200);
      await shot(path.split("/").slice(1).join("-"));
      check(over <= 1, `${path} runs ${over}px past the screen at 200% text`);
    }
    await stubReviews(page, { count: 2 });
    await open("/learn?view=today");
    await visible(page.getByTestId("today-decks"), "the decks of the day");
    const over = await atTextSize(page, 200);
    await shot("learn-today");
    check(over <= 1, `the reviews run ${over}px past the screen at 200% text`);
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

  "docs: the opening text keeps its lines' height when the fonts arrive":
    async ({ page }) => {
      let arrive;
      const held = new Promise((resolve) => (arrive = resolve));
      await page.route(/\.woff2/, async (route) => {
        await held;
        await route.continue();
      });
      await page.goto("/docs/api", { waitUntil: "domcontentloaded" });
      const lede = page.locator(".book-lede");
      await visible(lede, "the opening text");
      // A line that mixes prose and code is as tall as the taller face.
      const lineOf = () =>
        lede.evaluate((el) => {
          const line = document.createElement("p");
          line.className = el.className;
          for (const { name } of el.attributes)
            if (name.startsWith("data-v-")) line.setAttribute(name, "");
          line.innerHTML = "a <code>b</code>";
          el.after(line);
          const { height } = line.getBoundingClientRect();
          line.remove();
          return height;
        });
      const before = await lineOf();
      arrive();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() =>
        document.fonts.check('18px "Noto Serif JP"', "a"),
      );
      const after = await lineOf();
      check(
        Math.abs(after - before) < 1,
        `a line went from ${before}px to ${after}px`,
      );
      await page.unroute(/\.woff2/);
    },
};

/** Flows that fail on purpose in the browser console and are not held to it. */
export const NOISY_FLOWS = new Set([
  "practice: the free cards save the owner's answers, and say when one was not",
  "progress: a page left open counts again, and says when it could not",
  "reviews: a stranger gets the free cards, and a lost answer can be given again",
  "reviews: unreachable, they offer another try and a sign-in",
  "errors: a failed API shows an error state with retry",
  "errors: a future day and an unknown page are 404s",
  "errors: a page that breaks gives way to a charm with a way home",
]);

/** Flows whose result does not depend on the screen size run at desktop only. */
export const FLOW_SIZES = {
  "phone menu opens and closes": ["phone"],
  "learn: a kanji's answer fits, and the next card is where the last one was": [
    "phone",
  ],
  "kana: a sound picked in the chart opens its row on a phone": ["phone"],
  "header: larger text never pushes the menu off a phone": ["phone"],
  "header: held sideways, the menu scrolls to its last link": ["phone"],
  "larger text: no page runs past a phone's screen": ["phone"],
  "charms: a tapped tile stays put on a touch screen": ["phone"],
  "learn: held sideways, a phone shows the card, not only its options": [
    "phone",
  ],
  "today's word opens its page": ["desktop"],
  "front search leads to Explore": ["desktop"],
  "word page: the headword and its sections": ["desktop"],
  "word page: a rare kanji is drawn in the page's face": ["desktop"],
  "word page: the section links keep their own room on a phone": ["phone"],
  "kanji and parts: an index opens a detail": ["desktop"],
  "errors: a failed API shows an error state with retry": ["desktop"],
  "errors: a future day and an unknown page are 404s": ["desktop"],
  "music: off at load, menu opens, volume reachable": ["desktop"],
  "docs: the page text clears the stitched line on a phone": ["phone"],
  "kanji: 海 is found by typing, and Esc brings the index back": ["phone"],
};
export const sizesOf = (name) => FLOW_SIZES[name] ?? ["desktop", "phone"];
