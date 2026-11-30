/**
 * Memos for answers that depend only on the day (the JST `today` string) and
 * the bundled data, with an optional key (an entry's date, a kanji, a part).
 *
 * `memoByDay` is a one-slot memo for a function of `today` alone. The slot
 * holds the last day's answer; the next day's first call replaces it, so
 * nothing older is kept and a new word opens into a fresh answer at midnight
 * in Japan without a timer.
 *
 * `memoByDayAndKey` keeps one answer per key for the one day it holds. A call
 * with another day clears them all, and past `KEYED_MEMO_MAX_KEYS` keys the
 * oldest is dropped, so the memory stays bounded.
 *
 * The memos are per process: each server instance keeps its own.
 *
 * Answers are frozen (deeply), so a caller that tries to mutate a shared
 * answer throws instead of corrupting every later request. A frozen answer
 * must not embed a shared object (a catalogue entry, a bundled record) by
 * reference: copy it first, or that object would be frozen too.
 *
 * Only use these for functions of `today` and the key. A function that takes
 * a free-text filter has no bounded set of keys and is not memoized here.
 */

import { KEYED_MEMO_MAX_KEYS } from "./limits";

export type DayMemo<T> = ((today?: string) => T) & {
  /** The same computation with no memo, for tests that compare the two. */
  uncached: (today: string) => T;
};

export type KeyedDayMemo<K extends string, T> = ((
  key: K,
  today?: string,
) => T) & {
  /** The same computation with no memo, for tests that compare the two. */
  uncached: (key: K, today: string) => T;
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

/**
 * Memoizes `compute` per key for the last day it was asked about. A different
 * day empties the map; a new key past `KEYED_MEMO_MAX_KEYS` evicts the oldest
 * inserted key. An `undefined` answer is not kept: it is computed again on the
 * next call, so a key that matches nothing (typed by a reader) leaves nothing
 * in memory.
 */
export function memoByDayAndKey<K extends string, T>(
  compute: (key: K, today: string) => T,
  currentDay: () => string,
): KeyedDayMemo<K, T> {
  let day: string | undefined;
  const answers = new Map<K, T>();
  const memo = (key: K, today: string = currentDay()): T => {
    if (day !== today) {
      answers.clear();
      day = today;
    }
    if (answers.has(key)) return answers.get(key) as T;
    const value = deepFreeze(compute(key, today));
    if (value === undefined) return value;
    if (answers.size >= KEYED_MEMO_MAX_KEYS) {
      answers.delete(answers.keys().next().value as K);
    }
    answers.set(key, value);
    return value;
  };
  return Object.assign(memo, { uncached: compute });
}
