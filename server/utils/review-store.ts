import { badGateway } from "./api-response";
import type { ReviewConfig } from "./review-access";
import { REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_HARD_WORDS,
  REVIEW_NEW_PER_DAY,
} from "~~/shared/limits";
import type { ReviewCard, ReviewGrade } from "~~/shared/review";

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
 *  when it was the key that was refused. */
async function ask<T>(
  config: ReviewConfig,
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  let refused = false;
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
    refused = response.status === 401 || response.status === 403;
    if (!response.ok) throw new Error(`status ${response.status}`);
    return (await response.json()) as T;
  } catch (error) {
    console.error("Review database:", (error as Error).message);
    throw refused
      ? badGateway(
          "The review database refused the server's key.",
          REVIEW_KEY_REFUSED,
        )
      : badGateway("The review database did not answer.");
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
  Array.isArray(v.days) &&
  v.days.every(
    (d) =>
      isRecord(d) &&
      typeof d.date === "string" &&
      isFiniteNumber(d.answers) &&
      isFiniteNumber(d.knew),
  ) &&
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
  days: { date: string; answers: number; knew: number }[];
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
