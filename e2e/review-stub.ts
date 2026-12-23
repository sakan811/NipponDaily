import type { Page } from "@playwright/test";
import { REVIEW_KEY_REFUSED } from "../shared/error-copy.ts";

/**
 * Answers `/api/review` in the browser, in place of the owner's database: the
 * built app under test has none, and a test must not need a sign-in. The words
 * are the app's own, read from Explore. `fail` makes the next answer be lost;
 * `refused` answers as when the database refuses the server's key.
 */
export async function stubReviews(
  page: Page,
  { count = 3, later = 0 }: { count?: number; later?: number } = {},
) {
  const saved: { id: string; date: string; grade: string }[] = [];
  const stub = { saved, fail: false, refused: false };
  await page.route("**/api/review*", async (route) => {
    const request = route.request();
    if (stub.refused)
      return route.fulfill({
        status: 502,
        json: { statusCode: 502, data: { reason: REVIEW_KEY_REFUSED } },
      });
    if (request.method() !== "POST") {
      const answer = await page.request.get(
        `/api/explore?level=N5&limit=${count}`,
      );
      const { data } = await answer.json();
      const left = data.words.filter(
        (w: { date: string }) => !saved.some((s) => s.date === w.date),
      );
      return route.fulfill({
        json: {
          data: {
            due: left,
            fresh: [],
            dueCount: left.length + later,
            nextInDays: 1,
          },
        },
      });
    }
    if (stub.fail) {
      stub.fail = false;
      return route.abort();
    }
    const body = request.postDataJSON();
    saved.push(body);
    return route.fulfill({
      json: { data: { date: body.date, again: body.grade === "again" } },
    });
  });
  return stub;
}
