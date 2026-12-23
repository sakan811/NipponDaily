import type { Page } from "@playwright/test";
import { REVIEW_KEY_REFUSED } from "../shared/error-copy.ts";
import { addDays, jstDate } from "../shared/jst.ts";
import { PROGRESS_AHEAD_DAYS, PROGRESS_DAYS } from "../shared/limits.ts";
import { ROUTES } from "../shared/routes.ts";

/** A made-up month of reviews, for the progress page to draw. */
async function sampleProgress(page: Page) {
  const answer = await page.request.get("/api/explore?level=N5&limit=4");
  const { data } = await answer.json();
  const today = jstDate();
  return {
    words: { begun: 64, learning: 21, growing: 30, known: 13 },
    levels: [
      { level: "N5", begun: 52, known: 12, open: 400 },
      { level: "N4", begun: 12, known: 1, open: 380 },
    ],
    kanji: {
      begun: 48,
      known: 11,
      open: 320,
      grades: [
        { group: 1, begun: 30, known: 9, open: 76 },
        { group: 2, begun: 12, known: 2, open: 120 },
        { group: 8, begun: 6, known: 0, open: 110 },
        { group: 99, begun: 0, known: 0, open: 14 },
      ],
    },
    kana: {
      hiragana: { begun: 42, known: 19, open: 46, unseen: [..."ぬへむゆ"] },
      katakana: {
        begun: 14,
        known: 4,
        open: 46,
        unseen: [
          ..."アウエオキケサシセソチツテトナニヌネノハヒヘホマミムメモヤユヨワ",
        ],
      },
    },
    answers: 412,
    studiedDays: 24,
    days: Array.from({ length: PROGRESS_DAYS }, (_, i) => {
      const answers = i % 6 === 2 ? 0 : (i * 7) % 23;
      return {
        date: addDays(today, i - PROGRESS_DAYS + 1),
        answers,
        knew: Math.round(answers * 0.8),
      };
    }),
    due: Array.from({ length: PROGRESS_AHEAD_DAYS }, (_, i) => ({
      date: addDays(today, i),
      count: (i * 5 + 8) % 13,
    })),
    newLeft: 10,
    hard: data.words.map((word: object, i: number) => ({
      word,
      times: 6 - i,
      days: i * 10,
    })),
  };
}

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
  await page.route(/\/api\/review(?:[/?]|$)/, async (route) => {
    const request = route.request();
    if (request.url().endsWith(ROUTES.progress))
      return route.fulfill({ json: { data: await sampleProgress(page) } });
    if (stub.refused)
      return route.fulfill({
        status: 502,
        json: { statusCode: 502, data: { reason: REVIEW_KEY_REFUSED } },
      });
    if (request.method() !== "POST") {
      const answer = await page.request.get(
        `/api/explore?level=N5&limit=${count + 12}`,
      );
      const { data } = await answer.json();
      const left = data.words
        .slice(0, count)
        .filter((w: { date: string }) => !saved.some((s) => s.date === w.date));
      return route.fulfill({
        json: {
          data: {
            due: left,
            fresh: [],
            others: data.words.slice(count),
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
