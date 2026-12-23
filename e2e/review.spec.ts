import { test as plain } from "@playwright/test";
import { test, expect, hydrated } from "./fixtures";
import { stubReviews } from "./review-stub";

test("the owner's reviews: turn, answer, ask a forgotten word again, finish", async ({
  page,
}) => {
  const { saved } = await stubReviews(page, { count: 2 });
  await page.goto("/learn?view=today");
  await hydrated(page);
  const prompt = page.getByTestId("learn-prompt");
  const first = await prompt.innerText();
  await expect(page.getByTestId("review-good")).toHaveCount(0);

  // By keyboard alone: focus follows the cards.
  const reveal = page.getByTestId("learn-reveal");
  await reveal.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("1");
  await expect(prompt).not.toHaveText(first);
  await expect(reveal).toBeFocused();
  await expect(page.getByTestId("learn-answer")).toHaveCount(0);

  await reveal.click();
  await page.getByTestId("review-easy").click();
  await expect(prompt).toHaveText(first);
  await reveal.click();
  await page.getByTestId("review-good").click();
  await expect(page.getByTestId("review-done")).toBeFocused();
  expect(saved.map((s) => s.grade)).toEqual(["again", "easy", "good"]);
});

// The refusal is a 404 the browser reports as a console error, so this one
// does not use the fixture that forbids them.
plain("anyone else gets the free cards", async ({ page }) => {
  await page.goto("/learn?view=today");
  await hydrated(page);
  await expect(page.getByTestId("learn-card")).toBeVisible();
  await expect(page.getByTestId("learn-next")).toBeVisible();
  await expect(page.getByTestId("learn-views")).toHaveCount(0);
});
