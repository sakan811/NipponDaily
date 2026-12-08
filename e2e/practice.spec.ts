import { test, expect, hydrated } from "./fixtures";

/** The first word: it has example sentences with readings over their kanji. */
const WORD = "/words/2009-10-27";

test("the practice switches hide and show, keep focus, and keep nothing", async ({
  page,
}) => {
  await page.goto(WORD);
  await hydrated(page);

  // Covering the meaning keeps keyboard focus on the same switch.
  const cover = page.getByTestId("word-cover");
  await cover.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("word-meaning")).toHaveCount(0);
  await expect(cover).toBeFocused();
  await expect(cover).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId("word-cover-kana").click();
  await expect(page.getByTestId("word-kana")).toHaveCount(0);
  await page.getByTestId("word-kana-reveal").click();
  await expect(page.getByTestId("word-kana")).toBeVisible();

  await page.getByTestId("word-readings-toggle").click();
  await expect(page.locator('[data-testid="word-example"] rt')).toHaveCount(0);

  await page.getByTestId("word-blank-toggle").click();
  await expect(page.getByTestId("word-blank").first()).toBeVisible();

  await page.getByTestId("word-cover-english").click();
  await expect(page.getByTestId("word-example-en")).toHaveCount(0);
  await page.getByTestId("word-example-en-reveal").first().click();
  await expect(page.getByTestId("word-example-en")).toHaveCount(1);

  // Nothing was stored: a fresh load starts with everything showing.
  await page.reload();
  await hydrated(page);
  await expect(page.getByTestId("word-meaning")).toBeVisible();
  await expect(page.getByTestId("word-kana")).toBeVisible();
  await expect(page.getByTestId("word-blank")).toHaveCount(0);
  await expect(
    page.locator('[data-testid="word-example"] rt').first(),
  ).toBeVisible();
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
});
