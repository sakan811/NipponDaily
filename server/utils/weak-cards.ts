import type { PracticeState, ProgressState } from "./review-store";
import { REVIEW_SESSION_LIMIT } from "~~/shared/limits";
import { reviewStage, type CardDeck } from "~~/shared/review";

/**
 * The cards a deck's owner knows least, for a revision between the reviews:
 * begun, not due today and not well known yet. Those forgotten most often come
 * first, a miss on the free flashcards counting as one, then those that stay
 * away for the fewest days.
 */
export function weakCards(
  deck: CardDeck,
  held: readonly string[],
  due: readonly string[],
  progress: ProgressState,
  practice: PracticeState | null,
): string[] {
  const inDeck = new Set(held);
  const waiting = new Set(due);
  const times = new Map(progress.hard.map((h) => [h.date, h.times]));
  for (const [of, card, , , knewLast] of practice?.cards ?? [])
    if (of === deck && !knewLast) times.set(card, (times.get(card) ?? 0) + 1);
  return progress.words
    .filter(
      ([card, days]) =>
        inDeck.has(card) && !waiting.has(card) && reviewStage(days) !== "known",
    )
    .sort(
      ([a, daysA], [b, daysB]) =>
        (times.get(b) ?? 0) - (times.get(a) ?? 0) || daysA - daysB,
    )
    .slice(0, REVIEW_SESSION_LIMIT)
    .map(([card]) => card);
}
