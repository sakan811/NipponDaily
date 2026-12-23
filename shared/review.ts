/**
 * Spaced repetition: when a word comes back after an answer. A plain form of
 * SM-2: a word known is asked again after a growing number of days, a word
 * forgotten is asked again the same day. Pure and data-free, so the server,
 * the review page and the tests share it.
 */
import { addDays } from "./jst";
import {
  REVIEW_GROWING_DAYS,
  REVIEW_KNOWN_DAYS,
  REVIEW_MAX_INTERVAL_DAYS,
} from "./limits";

/** The answers a reader can give, hardest first. */
export const REVIEW_GRADES = [
  { id: "again", label: "Again" },
  { id: "hard", label: "Hard" },
  { id: "good", label: "Good" },
  { id: "easy", label: "Easy" },
] as const;

export type ReviewGrade = (typeof REVIEW_GRADES)[number]["id"];

/** The two choices shown when self-grading a card in flip mode. */
export const REVIEW_BINARY_GRADES = [
  { id: "again", label: "Missed" },
  { id: "good", label: "Knew it" },
] as const satisfies readonly { id: ReviewGrade; label: string }[];

export const REVIEW_GRADE_IDS = REVIEW_GRADES.map((g) => g.id) as [
  ReviewGrade,
  ...ReviewGrade[],
];

/** Where a word stands in the schedule. */
export interface ReviewCard {
  /** The day (Japan) it is asked next. */
  dueOn: string;
  intervalDays: number;
  /** How fast its interval grows. */
  ease: number;
  /** Answers in a row that were not "again". */
  reps: number;
  /** How often it was forgotten after being known. */
  lapses: number;
}

/** How well a word is known, by the days it now stays away. */
export type ReviewStage = "learning" | "growing" | "known";
export const reviewStage = (days: number): ReviewStage =>
  days >= REVIEW_KNOWN_DAYS
    ? "known"
    : days >= REVIEW_GROWING_DAYS
      ? "growing"
      : "learning";

const FIRST_EASE = 2.5;
const MIN_EASE = 1.3;
const EASE_STEP: Record<ReviewGrade, number> = {
  again: -0.2,
  hard: -0.15,
  good: 0,
  easy: 0.15,
};
/** The first two intervals, before the ease takes over. */
const FIRST_DAYS = { hard: 1, good: 1, easy: 4 } as const;
const SECOND_DAYS = { hard: 3, good: 6, easy: 8 } as const;
const HARD_GROWTH = 1.2;
const EASY_BONUS = 1.3;

function nextInterval(
  card: ReviewCard,
  grade: Exclude<ReviewGrade, "again">,
): number {
  if (card.reps === 0) return FIRST_DAYS[grade];
  const last = card.intervalDays;
  // A known word never comes back sooner than last time.
  if (card.reps === 1) return Math.max(last + 1, SECOND_DAYS[grade]);
  const hard = Math.max(last + 1, Math.round(last * HARD_GROWTH));
  if (grade === "hard") return hard;
  const good = Math.max(hard + 1, Math.round(last * card.ease));
  if (grade === "good") return good;
  return Math.max(good + 1, Math.round(last * card.ease * EASY_BONUS));
}

/** The card after an answer on `today`; no card yet means a new word. */
export function schedule(
  card: ReviewCard | undefined,
  grade: ReviewGrade,
  today: string,
): ReviewCard {
  const from = card ?? {
    dueOn: today,
    intervalDays: 0,
    ease: FIRST_EASE,
    reps: 0,
    lapses: 0,
  };
  const ease = Math.max(
    MIN_EASE,
    Math.round((from.ease + EASE_STEP[grade]) * 100) / 100,
  );
  if (grade === "again")
    return {
      dueOn: today,
      intervalDays: 0,
      ease,
      reps: 0,
      lapses: from.lapses + (from.reps > 0 ? 1 : 0),
    };
  const intervalDays = Math.min(
    REVIEW_MAX_INTERVAL_DAYS,
    nextInterval(from, grade),
  );
  return {
    dueOn: addDays(today, intervalDays),
    intervalDays,
    ease,
    reps: from.reps + 1,
    lapses: from.lapses,
  };
}
