import { test, expect } from "./fixtures";
import { SECTION_PATHS } from "../shared/nav";

const PAGES = [
  ["/", "NipponDaily"],
  ["/explore", "Explore"],
  ["/patterns", "Patterns"],
  ["/parts", "Parts"],
  ["/kanji", "Kanji"],
  ["/kana", "Kana"],
  ["/learn?view=kana", "Kana"],
  ["/progress", "Your progress"],

  ["/learn", "Learn"],
  ["/docs", "Docs"],
] as const;

test.describe("every page", () => {
  for (const [path] of PAGES) {
    test(`${path} has exactly one main#main`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main#main")).toHaveCount(1);
    });

    test(`${path} renders one heading and no errors`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      // The page cannot be scrolled sideways ("Fits every device"). The body clips
      // overflow, so what counts is whether a scroll moves it, not its width.
      const scrolled = await page.evaluate(() => {
        window.scrollTo(200, 0);
        return window.scrollX;
      });
      expect(scrolled).toBe(0);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test("Tab from the top of the front page reaches a skip link to main", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.locator('a[href="#main"]');
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  // Activating the link moves the keyboard position into main: the next Tab
  // lands on something inside it.
  await page.keyboard.press("Tab");
  const inMain = await page.evaluate(
    () => !!document.activeElement?.closest("main#main"),
  );
  expect(inMain).toBe(true);
});

test("the home page opens today's word", async ({ page }) => {
  await page.goto("/");
  const term = (await page.getByTestId("today-term").textContent())!.trim();
  await page.getByTestId("today-word").click();
  await expect(page).toHaveURL(/\/words\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(term);
});

test("the header marks the section a reader is in, on its sub-pages too", async ({
  page,
}) => {
  // The active class, not its hover: variant.
  const ACTIVE = /(?:^|\s)text-primary-600(?:\s|$)/;
  await page.setViewportSize({ width: 1280, height: 800 });
  const desktopLink = (path: string) =>
    page.locator(`header nav a[href="${path}"]`).first();

  await page.goto(SECTION_PATHS.kanji);
  await expect(desktopLink(SECTION_PATHS.kanji)).toHaveClass(ACTIVE);
  await expect(desktopLink(SECTION_PATHS.explore)).not.toHaveClass(ACTIVE);

  // A single kanji's page still belongs to the Kanji section.
  await page.locator(`main a[href^="${SECTION_PATHS.kanji}/"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`${SECTION_PATHS.kanji}/.+`));
  await expect(desktopLink(SECTION_PATHS.kanji)).toHaveClass(ACTIVE);
});

test("a kanji and a part open their own detail pages", async ({ page }) => {
  for (const base of [SECTION_PATHS.kanji, "/parts"]) {
    await page.goto(`${base}/日`);
    await expect(page.locator("main#main")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("日");
  }
});
