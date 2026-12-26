import { EXPLORE_PAGE_SIZE } from "../shared/limits";
import { test, expect, hydrated } from "./fixtures";

/** Unfolds one filter group, as a visitor would (one is open at a time). On a
 *  phone the groups themselves start folded behind one "Filters" button. */
const openGroup = async (
  page: import("@playwright/test").Page,
  key: string,
) => {
  const toggle = page.getByTestId("filter-toggle");
  if (
    (await toggle.isVisible()) &&
    (await toggle.getAttribute("aria-expanded")) === "false"
  )
    await toggle.click();
  await page.getByTestId(`facet-tab-${key}`).click();
};

/** The shown count, or NaN while a new filter loads ("Finding the words…"),
 *  so `expect.poll` keeps waiting instead of throwing. */
const count = async (page: import("@playwright/test").Page) => {
  const text = await page.getByTestId("explore-count").textContent();
  const shown = /^\s*([\d,]+)\s+words?/.exec(text ?? "")?.[1];
  return shown ? Number(shown.replaceAll(",", "")) : Number.NaN;
};

test("a level chip narrows the list, writes the URL, and Clear undoes it", async ({
  page,
}) => {
  await page.goto("/explore");
  await hydrated(page);
  await expect(page.getByTestId("explore-count")).toBeVisible();
  const all = await count(page);

  await openGroup(page, "level");
  const chip = page
    .getByTestId("facet-level")
    .getByRole("button", { pressed: false })
    .and(page.locator(":not([disabled])"))
    .first();
  await chip.click();

  await expect(page).toHaveURL(/[?&]level=N\d/);
  await expect(
    page.getByTestId("facet-level").getByRole("button", { pressed: true }),
  ).toHaveCount(1);
  await expect.poll(() => count(page)).toBeLessThan(all);

  await page.getByTestId("explore-clear").click();
  await expect.poll(() => count(page)).toBe(all);
  await expect(page).not.toHaveURL(/level=/);
});

test("a filter in the URL is applied on load", async ({ page }) => {
  await page.goto("/explore?level=N1");
  await hydrated(page);
  await openGroup(page, "level");
  await expect(
    page.getByTestId("facet-level").getByRole("button", { name: /N1/ }),
  ).toHaveAttribute("aria-pressed", "true");
  const results = page.getByTestId("explore-word");
  await expect(results.first()).toBeVisible();
  for (const text of await results.allTextContents()) {
    expect(text).toContain("N1");
  }
});

test("any/all gives the counts the API gives for two processes", async ({
  page,
  request,
}) => {
  const total = async (query: string) =>
    (await (await request.get(`/api/explore?${query}`)).json()).data.count;

  await page.goto("/explore");
  await hydrated(page);
  await expect(page.getByTestId("explore-count")).toBeVisible();
  await openGroup(page, "process");
  const chips = page
    .getByTestId("facet-process")
    .getByRole("button")
    .and(page.locator(":not([disabled])"));
  await chips.nth(0).click();
  await chips.nth(1).click();
  await expect(page).toHaveURL(/process=[^&]+(,|%2C)[^&]+/);
  await openGroup(page, "match");
  const process = new URL(page.url()).searchParams.get("process")!;

  await expect(page.getByTestId("match-any")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect.poll(() => count(page)).toBe(await total(`process=${process}`));

  await page.getByTestId("match-all").click();
  await expect(page).toHaveURL(/match=all/);
  const all = await total(`process=${process}&match=all`);
  await expect.poll(() => count(page)).toBe(all);
  expect(all).toBeLessThanOrEqual(await total(`process=${process}`));
});

/** Today's word, as the API serves it. */
const today = async (page: import("@playwright/test").Page) => {
  const body = await (await page.request.get("/api/daily-word")).json();
  return body.data.entry as { term: string; meaning: string };
};

/**
 * Runs `search` (types into the box) and waits for the URL to carry the query.
 *
 * The page renders every matching word, so on a slow runner (Firefox in CI) the
 * first render keeps the browser busy for seconds and the 250 ms debounce runs
 * late; the wait is long for that reason, not because the app is expected to
 * take that long. If the URL still does not change, the failure says what the
 * page and the API did meanwhile.
 */
async function searchReachesUrl(
  page: import("@playwright/test").Page,
  search: () => Promise<void>,
) {
  const seen: string[] = [];
  const t0 = Date.now();
  const at = () => `${Date.now() - t0}ms`;
  page.on("response", (r) => {
    if (r.url().includes("/api/")) {
      const { pathname, search: query } = new URL(r.url());
      seen.push(
        `${at()} ${r.status()} ${pathname}${decodeURIComponent(query).slice(0, 30)}`,
      );
    }
  });
  page.on("console", (m) => {
    if (m.type() === "error")
      seen.push(`${at()} console.error: ${m.text().slice(0, 100)}`);
  });
  page.on("pageerror", (e) =>
    seen.push(`${at()} pageerror: ${e.message.slice(0, 100)}`),
  );

  await search();
  try {
    await expect(page).toHaveURL(/[?&]q=/, { timeout: 20_000 });
  } catch (error) {
    const box = page.getByTestId("explore-search");
    throw new Error(
      `the search never reached the URL: ${JSON.stringify({
        url: page.url(),
        value: await box.inputValue().catch(() => "?"),
        recent: seen.slice(-10),
      })}`,
      { cause: error },
    );
  }
}

/** Opens Explore and waits until its first list of words is on the page. */
async function openExplore(page: import("@playwright/test").Page) {
  await page.goto("/explore");
  await hydrated(page);
  await expect(page.getByTestId("explore-count")).toBeVisible();
}

test("searching finds a word by its meaning", async ({ page }) => {
  test.setTimeout(60_000);
  // Typed with fill(), in plain Latin letters: every engine delivers those.
  const { term, meaning } = await today(page);
  const query = /[\x20-\x7e]{3,40}/.exec(meaning)![0].trim();

  await openExplore(page);
  await searchReachesUrl(page, () =>
    page.getByTestId("explore-search").fill(query),
  );
  await expect(
    page.getByTestId("explore-word").filter({ hasText: term }).first(),
  ).toBeVisible();
});

test("searching finds a word by its Japanese term", async ({ page }) => {
  test.setTimeout(60_000);
  // The same with today's Japanese term, typed as a keystroke would deliver it.
  const { term } = await today(page);

  await openExplore(page);
  await searchReachesUrl(page, () =>
    page.getByTestId("explore-search").fill(term),
  );
  await expect(
    page.getByTestId("explore-word").filter({ hasText: term }).first(),
  ).toBeVisible();
});

test("Show more lists another page and the count stays the whole", async ({
  page,
}) => {
  await openExplore(page);
  const words = page.getByTestId("explore-word");
  const before = await words.count();
  const all = await count(page);
  expect(before).toBeLessThan(all);

  await page.getByTestId("explore-more").click();
  await expect.poll(() => words.count()).toBeGreaterThan(before);
  expect(await count(page)).toBe(all);
});

test("the sort orders the list, writes the URL, and newest leaves it out", async ({
  page,
  request,
}) => {
  const firstDate = async (query: string) =>
    (await (await request.get(`/api/explore?${query}`)).json()).data.words[0]
      .date as string;
  const firstLink = page.getByTestId("explore-word").first();
  // The check below only means something if the oldest word is not the newest.
  expect(await firstDate("sort=oldest")).not.toBe(await firstDate(""));

  await page.goto("/explore");
  await hydrated(page);
  await expect(page.getByTestId("explore-count")).toBeVisible();
  await expect(firstLink).toHaveAttribute(
    "href",
    `/words/${await firstDate("")}`,
  );

  await page.getByTestId("explore-sort").selectOption("oldest");
  await expect(page).toHaveURL(/[?&]sort=oldest/);
  await expect(firstLink).toHaveAttribute(
    "href",
    `/words/${await firstDate("sort=oldest")}`,
  );

  await page.getByTestId("explore-sort").selectOption("newest");
  await expect(page).not.toHaveURL(/sort=/);
});

test("a search lists the best match first, and sort=newest still works from a shared link", async ({
  page,
}) => {
  await page.goto("/explore?q=water");
  await hydrated(page);
  await expect(page.getByTestId("explore-sort")).toHaveValue("relevance");
  await expect(page.getByTestId("explore-word").first()).toContainText("水");

  await page.goto("/explore?q=water&sort=newest");
  await hydrated(page);
  await expect(page.getByTestId("explore-sort")).toHaveValue("newest");
  await expect(page.getByTestId("explore-word").first()).not.toContainText(
    /^水\n/,
  );
});

test("Back from a word returns to the same results, as long as they were", async ({
  page,
}) => {
  await openExplore(page);
  await page.getByTestId("explore-more").click();
  const words = page.getByTestId("explore-word");
  await expect.poll(() => words.count()).toBeGreaterThan(EXPLORE_PAGE_SIZE);
  const shown = await words.count();
  const card = words.nth(shown - 5);
  await card.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => Math.round(window.scrollY));

  await card.click();
  await expect(page).toHaveURL(/\/words\//);
  await page.goBack();
  await expect.poll(() => words.count()).toBe(shown);
  await expect
    .poll(() => page.evaluate(() => Math.round(window.scrollY)))
    .toBeGreaterThan(y - 50);
});

test("a word opened from filtered results leads back to those results", async ({
  page,
}) => {
  await page.goto("/explore?level=N5");
  await hydrated(page);
  await page.getByTestId("explore-word").first().click();
  await expect(page).toHaveURL(/\/words\//);
  await expect(
    page.getByRole("link", { name: "Explore the words" }),
  ).toHaveAttribute("href", "/explore?level=N5");
});
