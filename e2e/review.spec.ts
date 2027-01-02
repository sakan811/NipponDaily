import { test as plain } from "@playwright/test";
import { test, expect, hydrated } from "./fixtures";
import { answerBy, askBy, stubReviews } from "./review-stub";

test("the owner's reviews: turn, answer, ask a forgotten word again, finish", async ({
  page,
}) => {
  const { saved } = await stubReviews(page, { count: 2 });
  await page.goto("/learn?view=today");
  await hydrated(page);
  await answerBy(page, "flip");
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
  await page.getByTestId("review-good").click();
  await expect(prompt).toHaveText(first);
  await reveal.click();
  await page.getByTestId("review-good").click();
  await expect(page.getByTestId("review-done")).toBeFocused();
  await expect(page.getByTestId("review-done")).toContainText(
    `You answered ${saved.length} cards.`,
  );
  expect(saved.map((s) => s.grade)).toEqual(["again", "good", "good"]);
});

test("a mis-tapped answer is taken back, and its card asked again", async ({
  page,
}) => {
  const { saved } = await stubReviews(page, { count: 2 });
  await page.goto("/learn?view=today");
  await hydrated(page);
  await answerBy(page, "flip");
  const prompt = page.getByTestId("learn-prompt");
  const first = await prompt.innerText();
  await page.getByTestId("learn-reveal").click();
  await page.getByTestId("review-again").click();
  await expect(prompt).not.toHaveText(first);
  await page.getByTestId("review-undo").click();
  await expect(prompt).toHaveText(first);
  await expect(page.getByTestId("learn-reveal")).toBeFocused();
  expect(saved).toEqual([]);
});

test("a new word is shown first, then asked, and a miss is explained and listed", async ({
  page,
}) => {
  const { saved } = await stubReviews(page, { count: 2, fresh: 2 });
  await page.goto("/learn?view=today");
  await hydrated(page);
  await askBy(page, "term");
  const card = page.getByTestId("learn-card");
  await expect(card).toContainText("New word");
  await expect(page.getByTestId("learn-meaning")).toBeVisible();
  await expect(page.getByTestId("learn-sentence")).toBeVisible();
  const first = await page.getByTestId("learn-prompt").innerText();
  await page.getByTestId("review-learn").click();
  await expect(page.getByTestId("review-learn")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("learn-prompt")).toHaveText(first);
  expect(saved).toEqual([]);

  await page.getByTestId("quiz-wrong").first().click();
  await expect(page.getByTestId("quiz-picked")).toContainText(" is ");
  await expect(page.getByTestId("learn-sentence")).toBeVisible();
  await page.getByTestId("review-next").click();
  for (let i = 0; i < 2; i++) {
    await page.getByTestId("quiz-right").click();
    await page.getByTestId("review-next").click();
  }
  await expect(page.getByTestId("review-missed").getByRole("link")).toHaveText([
    first,
  ]);
  expect(saved.map((s) => s.grade)).toEqual(["again", "good", "good"]);
});

// The refusal is a 404 the browser reports as a console error, so this one
// does not use the fixture that forbids them.
plain("anyone else gets the free cards", async ({ page }) => {
  await page.goto("/learn?view=today");
  await hydrated(page);
  await expect(page.getByTestId("learn-card")).toBeVisible();
  await expect(page.getByTestId("learn-next")).toBeVisible();
  await expect(page.getByTestId("learn-view-today")).toHaveCount(0);
});

test("a missed choice is asked again, and the progress page adds it up", async ({
  page,
}) => {
  const { saved } = await stubReviews(page, { count: 2 });
  await page.goto("/learn?view=today");
  await hydrated(page);
  await askBy(page, "term");
  await page.getByTestId("quiz-wrong").first().click();
  await expect(page.getByTestId("quiz-verdict")).toHaveText("Not this time.");
  await expect(page.getByTestId("review-again")).toHaveCount(0);
  await expect(page.getByTestId("review-next")).toBeVisible();
  await expect.poll(() => saved.map((s) => s.grade)).toEqual(["again"]);
  await page.getByTestId("learn-progress-link").click();
  await expect(page.getByTestId("progress")).toBeVisible();
  await expect(page.getByTestId("progress-overview")).toBeVisible();
  await expect(page.getByTestId("progress-next")).toBeVisible();
  await expect(page.getByTestId("progress-hard")).toBeVisible();
  await page.getByTestId("progress-tab-kanji").click();
  await expect(page.getByTestId("progress-kanji")).toBeVisible();
  await expect(page.getByTestId("progress-levels")).toHaveCount(0);
  await page.getByTestId("progress-tab-kana").click();
  await expect(page.getByTestId("progress-kana")).toBeVisible();
  await expect(page).toHaveURL(/\/progress\?view=kana$/);
  await page.getByTestId("progress-tab-all").click();
  await expect(page.getByTestId("progress-overview")).toBeVisible();
});

test("a question whose answer was shown is saved as missed", async ({
  page,
}) => {
  const { saved, practised } = await stubReviews(page, { count: 2 });
  await page.goto("/learn?view=today");
  await hydrated(page);
  await askBy(page, "term");
  await page.getByTestId("learn-reveal").click();
  await expect(page.getByTestId("quiz-verdict")).toHaveText("Not this time.");
  await expect(page.getByTestId("review-good")).toHaveCount(0);
  await expect(page.getByTestId("review-next")).toBeVisible();
  await expect.poll(() => saved.map((s) => s.grade)).toEqual(["again"]);
  await page.getByTestId("learn-view-kana").click();
  await expect(page.getByTestId("practice-saving")).toBeVisible();
  await page.getByTestId("learn-reveal").click();
  await expect(page.getByTestId("practice-grade")).toHaveCount(0);
  await expect.poll(() => practised.map((p) => p.knew)).toEqual([false]);
});

test("the owner's answers on the free cards are saved, chosen or only turned, and reach the progress page", async ({
  page,
}) => {
  const { practised } = await stubReviews(page, { count: 2 });
  await page.goto("/learn?view=today");
  await hydrated(page);
  await expect(page.getByTestId("learn-card")).toBeVisible();
  await page.getByTestId("learn-view-kana").click();
  await expect(page.getByTestId("practice-saving")).toContainText("0 so far");
  await page.getByTestId("quiz-right").click();
  await expect(page.getByTestId("practice-saving")).toContainText("1 so far");
  await page.getByTestId("learn-next").click();
  await answerBy(page, "flip");
  await page.getByTestId("learn-reveal").click();
  await page.getByTestId("practice-again").click();
  await expect(page.getByTestId("learn-position")).toContainText("Card 3 of");
  await expect
    .poll(() => practised.map((p) => [p.deck, p.card, p.knew]))
    .toEqual([
      ["kana", "あ", true],
      ["kana", "い", false],
    ]);
  await page
    .getByTestId("practice-saving")
    .getByRole("link", { name: "your progress" })
    .click();
  await page.getByTestId("progress-tab-kana").click();
  await expect(page.getByTestId("progress-practice")).toBeVisible();
});

test("the kanji and the kana have reviews of their own, one leading to the next", async ({
  page,
}) => {
  const { saved } = await stubReviews(page, { count: 1 });
  await page.goto("/learn?view=today&deck=kanji");
  await hydrated(page);
  await page.getByTestId("quiz-right").click();
  await expect(page.getByTestId("learn-answer")).toBeVisible();
  await page.getByTestId("review-next").click();
  await expect(page.getByTestId("review-done")).toBeVisible();
  await page.getByTestId("review-go-kana").click();
  await expect(page).toHaveURL(/deck=kana$/);
  await askBy(page, "kana");
  await expect(page.getByTestId("learn-prompt")).toHaveText("あ");
  await page.getByTestId("quiz-right").click();
  await expect(page.getByTestId("review-next")).toBeVisible();
  await expect
    .poll(() => saved.map((s) => [s.deck, s.grade]))
    .toEqual([
      ["kanji", "good"],
      ["kana", "good"],
    ]);
  await page.getByTestId("learn-progress-link").click();
  await page.getByTestId("progress-tab-kana").click();
  await expect(page.getByTestId("progress-deck")).toBeVisible();
});
