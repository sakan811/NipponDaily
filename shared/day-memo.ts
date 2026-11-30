/**
 * A one-slot memo for a function whose answer depends only on the day (the
 * JST `today` string) and the bundled data. The slot holds the last day's
 * answer; the next day's first call replaces it, so nothing older is kept and
 * a new word opens into a fresh answer at midnight in Japan without a timer.
 *
 * The memo is per process: each server instance keeps its own slot.
 *
 * Answers are frozen (deeply), so a caller that tries to mutate a shared
 * answer throws instead of corrupting every later request.
 *
 * Only use it for functions of `today` alone. A function that also takes a
 * filter, a word, a kanji or a morpheme needs a key per call and is not
 * memoized here.
 */

export type DayMemo<T> = ((today?: string) => T) & {
  /** The same computation with no memo, for tests that compare the two. */
  uncached: (today: string) => T;
};

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Memoizes `compute` for the last day it was asked about. `currentDay` supplies
 * the day when a caller omits it (the default in the public signatures).
 */
export function memoByDay<T>(
  compute: (today: string) => T,
  currentDay: () => string,
): DayMemo<T> {
  let slot: { today: string; value: T } | undefined;
  const memo = (today: string = currentDay()): T => {
    if (slot?.today === today) return slot.value;
    const value = deepFreeze(compute(today));
    slot = { today, value };
    return value;
  };
  return Object.assign(memo, { uncached: compute });
}
