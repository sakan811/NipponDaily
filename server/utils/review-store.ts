import { badGateway } from "./api-response";
import type { ReviewConfig } from "./review-access";
import { REVIEW_DB_BEHIND, REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_HARD_WORDS,
  REVIEW_NEW_PER_DAY,
} from "~~/shared/limits";
import {
  PRACTICE_DECKS,
  type PracticeDeck,
  type ReviewCard,
  type ReviewGrade,
} from "~~/shared/review";
import type { DayAnswers } from "~~/types/index";

/** How long the database may take to answer. */
const TIMEOUT_MS = 8000;

/** What `review_state` answers (`supabase/migrations/`); words are their days. */
export interface ReviewState {
  due: string[];
  dueCount: number;
  seen: string[];
  introducedToday: number;
  nextDue: string | null;
}

/** One request to the database's REST API with the server's secret key. A
 *  failure is logged by its status alone and answered as a `502`, which says
 *  when it was the key that was refused, or a function not there yet. */
async function ask<T>(
  config: ReviewConfig,
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  let status = 0;
  try {
    const response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        apikey: config.supabaseSecretKey,
        "content-type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    if (!response.ok) throw new Error(`status ${status}`);
    return (await response.json()) as T;
  } catch (error) {
    console.error("Review database:", (error as Error).message);
    if (status === 401 || status === 403)
      throw badGateway(
        "The review database refused the server's key.",
        REVIEW_KEY_REFUSED,
      );
    if (status === 404)
      throw badGateway(
        "The review database is behind this version.",
        REVIEW_DB_BEHIND,
      );
    throw badGateway("The review database did not answer.");
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((item) => typeof item === "string");

const isReviewState = (v: unknown): v is ReviewState =>
  isRecord(v) &&
  isStringArray(v.due) &&
  isFiniteNumber(v.dueCount) &&
  isStringArray(v.seen) &&
  isFiniteNumber(v.introducedToday) &&
  (v.nextDue === null || typeof v.nextDue === "string");

const isDayList = (v: unknown): v is DayAnswers[] =>
  Array.isArray(v) &&
  v.every(
    (d) =>
      isRecord(d) &&
      typeof d.date === "string" &&
      isFiniteNumber(d.answers) &&
      isFiniteNumber(d.knew),
  );

const isProgressState = (v: unknown): v is ProgressState =>
  isRecord(v) &&
  Array.isArray(v.words) &&
  v.words.every(
    (w) =>
      Array.isArray(w) &&
      w.length === 2 &&
      typeof w[0] === "string" &&
      isFiniteNumber(w[1]),
  ) &&
  isFiniteNumber(v.answers) &&
  isFiniteNumber(v.studiedDays) &&
  isDayList(v.days) &&
  Array.isArray(v.due) &&
  v.due.every(
    (d) => isRecord(d) && typeof d.date === "string" && isFiniteNumber(d.count),
  ) &&
  Array.isArray(v.hard) &&
  v.hard.every(
    (h) => isRecord(h) && typeof h.date === "string" && isFiniteNumber(h.times),
  );

const expectShape = <T>(
  path: string,
  value: unknown,
  check: (v: unknown) => v is T,
): T => {
  if (!check(value)) {
    console.error("Review database:", `unexpected payload from ${path}`);
    throw badGateway("The review database did not answer.");
  }
  return value;
};

/** How many more new words a day takes once `introduced` have joined it. */
export const newWordsLeft = (introduced: number): number =>
  Math.max(0, REVIEW_NEW_PER_DAY - introduced);

export const readState = async (
  config: ReviewConfig,
  today: string,
  limit: number,
) =>
  expectShape(
    "rpc/review_state",
    await ask<unknown>(config, "rpc/review_state", {
      p_today: today,
      p_limit: limit,
    }),
    isReviewState,
  );

/** What `review_progress` answers; a word is its day and its interval. */
export interface ProgressState {
  words: [date: string, intervalDays: number][];
  answers: number;
  studiedDays: number;
  days: DayAnswers[];
  due: { date: string; count: number }[];
  hard: { date: string; times: number }[];
}

export const readProgress = async (config: ReviewConfig, today: string) =>
  expectShape(
    "rpc/review_progress",
    await ask<unknown>(config, "rpc/review_progress", {
      p_today: today,
      p_days: PROGRESS_DAYS,
      p_ahead: PROGRESS_AHEAD_DAYS,
      p_hard: PROGRESS_HARD_WORDS,
    }),
    isProgressState,
  );

/** What `practice_progress` answers; the card answered last comes first. */
export interface PracticeState {
  days: DayAnswers[];
  cards: [
    deck: PracticeDeck,
    card: string,
    answers: number,
    knew: number,
    knewLast: boolean,
  ][];
}

const isPracticeState = (v: unknown): v is PracticeState =>
  isRecord(v) &&
  isDayList(v.days) &&
  Array.isArray(v.cards) &&
  v.cards.every(
    (c) =>
      Array.isArray(c) &&
      c.length === 5 &&
      PRACTICE_DECKS.includes(c[0]) &&
      typeof c[1] === "string" &&
      isFiniteNumber(c[2]) &&
      isFiniteNumber(c[3]) &&
      typeof c[4] === "boolean",
  );

export const readPractice = async (
  config: ReviewConfig,
  today: string,
  days: number,
) =>
  expectShape(
    "rpc/practice_progress",
    await ask<unknown>(config, "rpc/practice_progress", {
      p_today: today,
      p_days: days,
    }),
    isPracticeState,
  );

/** Saves an answer on a free card; false when `id` was saved before. */
export const savePractice = (
  config: ReviewConfig,
  answer: { id: string; deck: PracticeDeck; card: string; knew: boolean },
) =>
  ask<boolean>(config, "rpc/record_practice", {
    p_id: answer.id,
    p_deck: answer.deck,
    p_card: answer.card,
    p_knew: answer.knew,
  });

/** Where a word stands, or undefined for one never answered. */
export async function readCard(
  config: ReviewConfig,
  date: string,
): Promise<ReviewCard | undefined> {
  const [row] = await ask<
    {
      due_on: string;
      interval_days: number;
      ease: number;
      reps: number;
      lapses: number;
    }[]
  >(
    config,
    `review_cards?word_date=eq.${date}&select=due_on,interval_days,ease,reps,lapses`,
  );
  return (
    row && {
      dueOn: row.due_on,
      intervalDays: row.interval_days,
      ease: Number(row.ease),
      reps: row.reps,
      lapses: row.lapses,
    }
  );
}

/** Saves an answer with the card it leads to; false when `id` was saved before. */
export const saveReview = (
  config: ReviewConfig,
  answer: { id: string; date: string; grade: ReviewGrade },
  card: ReviewCard,
  today: string,
) =>
  ask<boolean>(config, "rpc/record_review", {
    p_id: answer.id,
    p_word_date: answer.date,
    p_grade: answer.grade,
    p_today: today,
    p_due_on: card.dueOn,
    p_interval_days: card.intervalDays,
    p_ease: card.ease,
    p_reps: card.reps,
    p_lapses: card.lapses,
  });
