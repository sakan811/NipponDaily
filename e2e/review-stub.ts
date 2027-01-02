import type { Page } from "@playwright/test";
import { REVIEW_KEY_REFUSED } from "../shared/error-copy.ts";
import { addDays, jstDate } from "../shared/jst.ts";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  REVIEW_KANJI_WORDS,
} from "../shared/limits.ts";
import { ROUTES } from "../shared/routes.ts";
import { streakOf } from "../shared/streak.ts";

const sampleDeck = (
  today: string,
  begun: number,
  open: number,
  newLeft: number,
  hard: string,
) => ({
  begun,
  known: Math.round(begun / 5),
  open,
  answers: begun * 4,
  days: Array.from({ length: PROGRESS_DAYS }, (_, i) => ({
    date: addDays(today, i - PROGRESS_DAYS + 1),
    answers: (i * 3) % 14,
    knew: Math.round(((i * 3) % 14) * 0.75),
  })),
  due: Array.from({ length: PROGRESS_AHEAD_DAYS }, (_, i) => ({
    date: addDays(today, i),
    count: (i * 3 + 4) % 9,
  })),
  newLeft,
  recall: { answers: begun, knew: Math.round(begun * 0.95) },
  hard: [...hard].map((text, i) => ({ text, times: 4 - i, days: i * 12 })),
});

/** Two weeks of study with one day of rest, and `now` answers today. */
const sampleStreak = (now: number) => {
  const today = jstDate();
  const day = (ago: number, answers: number) => ({
    date: addDays(today, -ago),
    answers,
    knew: Math.round(answers * 0.8),
  });
  return streakOf(
    [
      [
        ...Array.from({ length: 14 }, (_, i) => day(i + 1, 24)).filter(
          (_, i) => i !== 3,
        ),
        day(0, now),
      ],
    ],
    today,
  );
};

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
    streak: sampleStreak(13),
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
    recall: { answers: 60, knew: 51 },
    practice: {
      word: {
        cards: 40,
        knewLast: 31,
        answers: 96,
        knew: 74,
        missed: data.words.map((w: { term: string; date: string }) => ({
          text: w.term,
          date: w.date,
        })),
      },
      kanji: {
        cards: 18,
        knewLast: 12,
        answers: 33,
        knew: 21,
        missed: [..."水火木金土日"].map((text) => ({ text })),
      },
      kana: {
        cards: 60,
        knewLast: 55,
        answers: 140,
        knew: 128,
        missed: [..."ぬめシツソ"].map((text) => ({ text })),
      },
      days: Array.from({ length: PROGRESS_DAYS }, (_, i) => ({
        date: addDays(today, i - PROGRESS_DAYS + 1),
        answers: (i * 5) % 17,
        knew: Math.round(((i * 5) % 17) * 0.7),
      })),
    },
    hard: data.words.map((word: object, i: number) => ({
      word,
      times: 6 - i,
      days: i * 10,
    })),
    decks: {
      kanji: sampleDeck(today, 34, 320, 5, "水火木"),
      kana: sampleDeck(today, 58, 92, 10, "ぬめシ"),
    },
  };
}

const KANA = [..."あいア"].map((kana) => ({ kana }));

/** The app's own kanji, the ones in the most words first. Read once in a run:
 *  every page asking again would use up the server's rate limit. */
let kanjiRead: Promise<{ char: string }[]> | undefined;
const sampleKanji = (page: Page) =>
  (kanjiRead ??= (async () => {
    const get = async (path: string) =>
      (await (await page.request.get(path)).json()).data;
    const { kanji } = await get(ROUTES.kanji);
    return Promise.all(
      kanji.slice(0, 7).map(async ({ char }: { char: string }) => {
        const detail = await get(
          `${ROUTES.kanjiDetail}?char=${encodeURIComponent(char)}`,
        );
        const word = detail.words.find(
          (w: { term: string }) =>
            w.term.split(char).length === 2 && w.term !== char,
        );
        return {
          ...detail,
          words: detail.words.slice(0, REVIEW_KANJI_WORDS),
          ...(word && { gap: { word, without: detail.lookAlikes } }),
        };
      }),
    );
  })());

/**
 * Answers `/api/review` in the browser, in place of the owner's database: the
 * built app under test has none, and a test must not need a sign-in. The words
 * are the app's own, read from Explore, the last `fresh` of them new. `fail` makes the next answer be lost;
 * `refused` answers as when the database refuses the server's key; `practised`
 * holds the answers given on the free cards.
 */
export async function stubReviews(
  page: Page,
  {
    count = 3,
    later = 0,
    fresh = 0,
    sentences = false,
  }: {
    count?: number;
    later?: number;
    fresh?: number;
    /** Each word has a sentence to leave it out of. */
    sentences?: boolean;
  } = {},
) {
  const saved: { id: string; deck: string; card: string; grade: string }[] = [];
  const practised: { id: string; deck: string; card: string; knew: boolean }[] =
    [];
  /** What every answer tells beside its cards. */
  const beside = () => ({
    heldNew: 0,
    newPerDay: 10,
    weak: 3,
    streak: sampleStreak(17 + saved.length),
  });
  const stub = { saved, practised, fail: false, refused: false };
  await page.route(/\/api\/review(?:[/?]|$)/, async (route) => {
    const request = route.request();
    if (request.url().endsWith(ROUTES.progress))
      return route.fulfill({ json: { data: await sampleProgress(page) } });
    if (request.url().endsWith(ROUTES.practice)) {
      if (request.method() !== "POST")
        return route.fulfill({
          json: { data: { date: jstDate(), answers: practised.length } },
        });
      if (stub.fail) {
        stub.fail = false;
        return route.abort();
      }
      practised.push(request.postDataJSON());
      return route.fulfill({
        json: { data: { saved: true, date: jstDate() } },
      });
    }
    if (request.url().endsWith(ROUTES.undo)) {
      const { id } = request.postDataJSON();
      const at = saved.findIndex((s) => s.id === id);
      if (at >= 0) saved.splice(at, 1);
      return route.fulfill({ json: { data: { undone: true } } });
    }
    if (stub.refused)
      return route.fulfill({
        status: 502,
        json: { statusCode: 502, data: { reason: REVIEW_KEY_REFUSED } },
      });
    if (request.method() !== "POST") {
      const deck = new URL(request.url()).searchParams.get("deck") ?? "word";
      const elsewhere = { word: count, kanji: count, kana: KANA.length };
      if (deck !== "word") {
        const items = deck === "kanji" ? await sampleKanji(page) : KANA;
        const open = items.filter(
          (k) => !saved.some((s) => s.card === ("char" in k ? k.char : k.kana)),
        );
        const size = deck === "kanji" ? count : KANA.length;
        return route.fulfill({
          json: {
            data: {
              ...beside(),
              due: open.slice(0, size),
              fresh: [],
              others: open.slice(size),
              dueCount: Math.min(size, open.length),
              nextInDays: 1,
              elsewhere,
            },
          },
        });
      }
      const answer = await page.request.get(
        `/api/explore?level=N5&limit=${count + 12}`,
      );
      const { data } = await answer.json();
      if (!data) throw new Error(`the words answered ${answer.status()}`);
      if (new URL(request.url()).searchParams.has("revise")) {
        const weak = data.words
          .slice(count, count + 2)
          .filter(
            (w: { date: string }) => !saved.some((s) => s.card === w.date),
          );
        return route.fulfill({
          json: {
            data: {
              ...beside(),
              due: weak,
              fresh: [],
              others: data.words.slice(count + 2),
              dueCount: weak.length,
              nextInDays: 1,
              elsewhere,
            },
          },
        });
      }
      const left = data.words
        .slice(0, count)
        .filter((w: { date: string }) => !saved.some((s) => s.card === w.date));
      return route.fulfill({
        json: {
          data: {
            ...beside(),
            ...(sentences && {
              sentences: Object.fromEntries(
                left.map((w: { date: string; term: string }, i: number) => [
                  w.date,
                  {
                    id: i + 1,
                    enId: i + 2,
                    ja: `きのう、駅のとなりの店で${w.term}を見ました。`,
                    en: "I saw it yesterday at the shop next to the station.",
                    form: w.term,
                    furigana: [
                      ["きのう、"],
                      ["駅", "えき"],
                      ["のとなりの"],
                      ["店", "みせ"],
                      ["で"],
                      [w.term],
                      ["を見ました。"],
                    ],
                  },
                ]),
              ),
            }),
            due: left.slice(0, left.length - fresh),
            fresh: left.slice(left.length - fresh),
            others: data.words.slice(count),
            dueCount: left.length - fresh + later,
            nextInDays: 1,
            elsewhere,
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
      json: { data: { card: body.card, again: body.grade === "again" } },
    });
  });
  return stub;
}

/** Picks one of the card options, which a phone folds away. */
async function pickOption(page: Page, testId: string) {
  const pick = page.getByTestId(testId);
  const options = page.getByTestId("learn-options");
  await page.getByTestId("learn-card").waitFor();
  const folded = !(await pick.isVisible());
  if (folded) await options.click();
  await pick.click();
  if (folded) await options.click();
}

/** Has the cards asked one way: “Mixed” picks by the day, and a test must not. */
export const askBy = (page: Page, way: string) =>
  pickOption(page, `learn-way-${way}`);

/** Has the cards answered in one style: “flip” is the one that is only turned,
 *  where the reader says whether they knew it. */
export const answerBy = (page: Page, style: string) =>
  pickOption(page, `learn-style-${style}`);
