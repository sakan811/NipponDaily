import { test, expect, hydrated } from "./fixtures";
import { STORAGE_KEYS } from "../shared/storage-keys";

/** The first word's page: its level links to that level's flashcards. */
const WORD = "/words/2009-10-27";

test("a word page links to flashcards at its level, which turn, step and keep nothing", async ({
  page,
}) => {
  await page.goto(WORD);
  await hydrated(page);
  await expect(page.getByTestId("word-practice")).toHaveCount(0);
  await page.getByTestId("word-learn-link").click();
  await expect(page).toHaveURL(/\/learn\?level=N\d$/);
  await hydrated(page);

  // Turning the card keeps keyboard focus on the same button.
  await expect(page.getByTestId("learn-answer")).toHaveCount(0);
  const reveal = page.getByTestId("learn-reveal");
  await reveal.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("learn-answer")).toBeVisible();
  await expect(reveal).toBeFocused();
  await expect(reveal).toContainText("Hide the answer");

  // The next card starts face down; the arrow keys step too.
  const position = page.getByTestId("learn-position");
  await page.getByTestId("learn-next").click();
  await expect(position).toContainText("Card 2 of");
  await expect(page.getByTestId("learn-answer")).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(position).toContainText("Card 1 of");

  // A phone folds the rows that set how the cards ask.
  const options = page.getByTestId("learn-options");
  if (await options.isVisible()) await options.click();
  await page.getByTestId("learn-mode-meaning").click();
  await expect(page.getByTestId("learn-mode-meaning")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Nothing was stored: a fresh load starts at the first card, face down.
  await page.getByTestId("learn-next").click();
  const stored = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    // Vue Router keeps the scroll positions of the pages visited in this
    // tab, as it does on every page; the deck adds nothing of its own.
    session: Object.keys(sessionStorage).filter(
      (key) => !key.startsWith("vue-router:"),
    ),
    cookie: document.cookie,
  }));
  const allowed: string[] = Object.values(STORAGE_KEYS);
  expect(stored.local.filter((key) => !allowed.includes(key))).toEqual([]);
  expect(stored.session).toEqual([]);
  expect(stored.cookie).toBe("");
  await page.reload();
  await hydrated(page);
  await expect(position).toContainText("Card 1 of");
  await expect(page.getByTestId("learn-mode-term")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("a kanji page hides its readings and tags how words read it", async ({
  page,
}) => {
  await page.goto("/kanji/日");
  await hydrated(page);

  await expect(page.getByTestId("kanji-word-kind").first()).toBeVisible();
  await expect(page.getByTestId("kanji-on")).toBeVisible();

  await page.getByTestId("kanji-hide-readings").click();
  await expect(page.getByTestId("kanji-on")).toHaveCount(0);
  await expect(page.getByTestId("kanji-kun")).toHaveCount(0);
  await expect(page.getByTestId("kanji-word-kind")).toHaveCount(0);

  // A word in the list opens its own page.
  await page.getByTestId("kanji-word").first().click();
  await expect(page).toHaveURL(/\/words\/\d{4}-\d{2}-\d{2}$/);
});

test("the kanji index groups by school grade through the URL", async ({
  page,
}) => {
  await page.goto("/kanji");
  await hydrated(page);
  await page
    .getByTestId("kanji-grouping")
    .getByRole("link", { name: "School grade" })
    .click();
  await expect(page).toHaveURL(/by=grade/);
  await expect(page.getByTestId("kanji-grade").first()).toContainText(
    "grade 1",
  );
});

test("an Explore starting point applies its filters", async ({ page }) => {
  await page.goto("/explore");
  await hydrated(page);
  await page.getByTestId("explore-start").first().click();
  await expect(page).toHaveURL(/level=N5/);
  await expect(page.getByTestId("explore-starts")).toHaveCount(0);
  // The shortcut row is gone; focus must not fall back to the document body.
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});
