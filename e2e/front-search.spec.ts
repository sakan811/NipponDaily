import { test, expect, hydrated } from "./fixtures";

test("a search from the front page lands on Explore with its results", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);

  await page.getByTestId("front-search-input").fill("taberu");
  await page.getByTestId("front-search-submit").click();

  await expect(page).toHaveURL(/\/explore\?q=taberu$/);
  await expect(page.getByTestId("explore-search")).toHaveValue("taberu");
  await expect(page.getByTestId("explore-word").first()).toBeVisible();
});
