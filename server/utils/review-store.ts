import { badGateway } from "./api-response";
import type { ReviewConfig } from "./review-access";
import { REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_HARD_WORDS,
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

export const readState = (config: ReviewConfig, today: string, limit: number) =>
  ask<ReviewState>(config, "rpc/review_state", {
    p_today: today,
    p_limit: limit,
  });

/** What `review_progress` answers; a word is its day and its interval. */
export interface ProgressState {
  words: [date: string, intervalDays: number][];
  answers: number;
  studiedDays: number;
  days: { date: string; answers: number; knew: number }[];
  due: { date: string; count: number }[];
  hard: { date: string; times: number }[];
}

export const readProgress = (config: ReviewConfig, today: string) =>
  ask<ProgressState>(config, "rpc/review_progress", {
    p_today: today,
    p_days: PROGRESS_DAYS,
    p_ahead: PROGRESS_AHEAD_DAYS,
    p_hard: PROGRESS_HARD_WORDS,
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
