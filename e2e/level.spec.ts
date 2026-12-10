import { test, expect, hydrated } from "./fixtures";

test("an At my level link shows a word of that level and writes the URL", async ({
  page,
}) => {
  await page.goto("/");
  await hydrated(page);

  await page.getByTestId("level-N5").click();

  await expect(page).toHaveURL(/[?&]level=N5/);
  await expect(page.getByTestId("level-N5")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByTestId("today-word")).toContainText("N5");

  await page.getByTestId("level-All").click();
  await expect(page).not.toHaveURL(/level=/);
});
