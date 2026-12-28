/**
 * Spaced repetition: when a word, a kanji or a kana comes back after an answer.
 * A plain form of SM-2: a card known is asked again after a growing number of
 * days, a card forgotten is asked again the same day. Pure and data-free, so the server,
 * the review page and the tests share it.
 */
import { wordNoun } from "./count";
import { addDays, daysBetween } from "./jst";
import {
  PROGRESS_RECENT_DAYS,
  REVIEW_GROWING_DAYS,
  REVIEW_KNOWN_DAYS,
  REVIEW_MAX_INTERVAL_DAYS,
  REVIEW_NEW_PER_DAY,
  REVIEW_PACE,
  REVIEW_PACE_LEAST_ANSWERS,
  REVIEW_RECALL_ANSWERS,
  REVIEW_RECALL_GOAL,
  REVIEW_RECALL_PACE,
} from "./limits";

/** The answers a reader can give: the two choices under a card that was only
 *  turned, and what a right or wrong quiz answer is saved as. */
export const REVIEW_GRADES = [
  { id: "again", label: "Missed" },
  { id: "good", label: "Knew it" },
] as const;

export type ReviewGrade = (typeof REVIEW_GRADES)[number]["id"];

/** What the flashcards teach: each has free cards and a review schedule of its
 *  own. */
export const CARD_DECKS = ["word", "kanji", "kana"] as const;
export type CardDeck = (typeof CARD_DECKS)[number];

/** The noun after a count of a deck's cards. */
export const cardNoun = (deck: CardDeck, n: number): string =>
  deck === "word" ? wordNoun(n) : deck;

export const REVIEW_GRADE_IDS = REVIEW_GRADES.map((g) => g.id) as [
  ReviewGrade,
  ...ReviewGrade[],
];

/** Where a card stands in its deck's schedule. */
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
/** What a miss takes off the ease, and what a card known gives back, so one
 *  hard week does not keep a card coming back often for good. */
const MISS_EASE = 0.2;
const KNOWN_EASE = 0.05;
/** The share of the days a card was late that counts as time remembered. */
const LATE_SHARE = 0.5;
/** The first two intervals, before the ease takes over. */
const FIRST_DAYS = 1;
const SECOND_DAYS = 6;
/** The answers in a row after which the pace of the reader's memory has set how
 *  long a card stayed away, so an answer to it says whether that pace fits. */
export const PACED_REPS = 2;
/** A known word stays away at least this much longer than last time. */
const MIN_GROWTH = 1.2;

const hundredths = (n: number) => Math.round(n * 100) / 100;

function nextInterval(card: ReviewCard, today: string, pace: number): number {
  if (card.reps === 0) return FIRST_DAYS;
  const last =
    card.intervalDays + Math.floor(LATE_SHARE * daysBetween(card.dueOn, today));
  if (card.reps === 1)
    return Math.max(last + 1, Math.round(SECOND_DAYS * pace));
  const least = Math.max(last + 1, Math.round(last * MIN_GROWTH)) + 1;
  return Math.max(least, Math.round(last * card.ease * pace));
}

/** The card after an answer on `today`; no card yet means a new word. A new one
 *  `known` before it was ever shown skips the first, short days. `pace` fits
 *  the days to the reader's memory (`recallPace`). */
export function schedule(
  card: ReviewCard | undefined,
  grade: ReviewGrade,
  today: string,
  known = false,
  pace = 1,
): ReviewCard {
  if (!card && known && grade === "good")
    return {
      dueOn: addDays(today, SECOND_DAYS),
      intervalDays: SECOND_DAYS,
      ease: FIRST_EASE,
      reps: 2,
      lapses: 0,
    };
  const from = card ?? {
    dueOn: today,
    intervalDays: 0,
    ease: FIRST_EASE,
    reps: 0,
    lapses: 0,
  };
  if (grade === "again")
    return {
      dueOn: today,
      intervalDays: 0,
      ease: Math.max(MIN_EASE, hundredths(from.ease - MISS_EASE)),
      reps: 0,
      lapses: from.lapses + (from.reps > 0 ? 1 : 0),
    };
  // Known again before its day (a page left open, say): that proves nothing
  // about the days it has yet to stay away.
  if (from.dueOn > today) return from;
  const intervalDays = Math.min(
    REVIEW_MAX_INTERVAL_DAYS,
    nextInterval(from, today, pace),
  );
  return {
    dueOn: addDays(today, intervalDays),
    intervalDays,
    ease: Math.min(FIRST_EASE, hundredths(from.ease + KNOWN_EASE)),
    reps: from.reps + 1,
    lapses: from.lapses,
  };
}

/** An answer to a card that had been away, and where the card stood before it. */
export interface RecallAnswer {
  knew: boolean;
  /** The day (Japan) it was given. */
  on: string;
  dueOn: string;
  intervalDays: number;
}

/** How many cards were asked after their days away, and how many were known. */
export interface Recall {
  answers: number;
  knew: number;
}

/** How late an answer may be, as a share of the days away, and still say
 *  whether those days fit: after a long break a miss says nothing about them. */
const ON_TIME_SHARE = 0.25;

/** What the answers given on their day add up to. One before its day (from a
 *  revision) is no test of the days away either. */
export function recallOf(answers: readonly RecallAnswer[]): Recall {
  const onTime = answers.filter(({ on, dueOn, intervalDays }) => {
    const late = daysBetween(dueOn, on);
    return late >= 0 && late <= Math.max(1, intervalDays * ON_TIME_SHARE);
  });
  return {
    answers: onTime.length,
    knew: onTime.filter((a) => a.knew).length,
  };
}

/** Whether there are enough answers to say anything about the memory. */
export const recallSays = ({ answers }: Recall): boolean =>
  answers >= REVIEW_PACE_LEAST_ANSWERS;

/** By how much the days away are stretched (over 1) or cut (under 1) so that
 *  about the goal is remembered. Memory is taken to fade by an even share a
 *  day, and answers at the goal are added so that a few lucky or unlucky ones
 *  move it little. */
export function recallPace(recall: Recall): number {
  if (!recallSays(recall)) return 1;
  const goal = REVIEW_RECALL_GOAL / 100;
  const added = REVIEW_RECALL_ANSWERS / 2;
  const share = (recall.knew + goal * added) / (recall.answers + added);
  const { least, most } = REVIEW_RECALL_PACE;
  return hundredths(
    Math.min(most, Math.max(least, Math.log(goal) / Math.log(share))),
  );
}

/** The due cards with the ones that would fade most by tomorrow first, for a
 *  day with more than one set holds. Short days away fade fastest; a card so
 *  late that it is most likely forgotten can wait. */
export function fadingFirst<
  T extends Pick<ReviewCard, "dueOn" | "intervalDays">,
>(cards: readonly T[], today: string): T[] {
  const loss = ({ dueOn, intervalDays }: T) => {
    const days = Math.max(1, intervalDays);
    const away = days + daysBetween(dueOn, today);
    return (REVIEW_RECALL_GOAL / 100) ** (away / days) / days;
  };
  return cards
    .map((card) => [loss(card), card] as const)
    .sort((a, b) => b[0] - a[0])
    .map(([, card]) => card);
}

/** How many new cards a deck brings in today: fewer while many of the last
 *  days' answers were misses, so what was begun settles first. */
export function newPerDay(
  deck: CardDeck,
  days: readonly { date: string; answers: number; knew: number }[],
  today: string,
): number {
  const recent = days.filter(
    ({ date }) =>
      date <= today && daysBetween(date, today) < PROGRESS_RECENT_DAYS,
  );
  const answers = recent.reduce((n, d) => n + d.answers, 0);
  const knew = recent.reduce((n, d) => n + d.knew, 0);
  const slower =
    answers >= REVIEW_PACE_LEAST_ANSWERS
      ? REVIEW_PACE.find(({ under }) => (100 * knew) / answers < under)
      : undefined;
  return Math.ceil(REVIEW_NEW_PER_DAY[deck] * (slower?.share ?? 1));
}
