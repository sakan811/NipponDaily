/**
 * Answers the API gave this tab today, so Back draws the page whole at once and
 * the browser can put the reader where they were: a page that waits for its
 * data again is short, and the scroll is cut to it. In memory only, never
 * stored; dropped when the day turns in Japan, when a new word opens.
 */
import { jstDate } from "~~/shared/jst";

/** How many answers are kept; the one used longest ago goes first. */
export const KEPT_ANSWERS = 30;

const kept = new Map<string, { day: string; answer: unknown }>();

/** Keeps `answer`, which the server gave on `day` (a date in Japan). */
export function keepAnswer(key: string, answer: unknown, day: string): void {
  if (answer === null || answer === undefined) return;
  kept.delete(key);
  kept.set(key, { day, answer });
  if (kept.size > KEPT_ANSWERS) kept.delete(kept.keys().next().value!);
}

/** The answer kept under `key`, or undefined once its day is over. */
export function keptAnswer<T>(key: string): T | undefined {
  const found = kept.get(key);
  if (!found) return undefined;
  kept.delete(key);
  if (found.day !== jstDate()) return undefined;
  kept.set(key, found);
  return found.answer as T;
}
