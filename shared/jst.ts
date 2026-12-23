/**
 * Japan Standard Time, written once. It is UTC+9 all year (no daylight
 * saving), so a calendar day in Japan is the UTC day shifted by a fixed
 * offset. The day's word, the season, the cache lifetime and the sitemap all
 * follow this calendar. Data-free and import-free.
 */

export const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Milliseconds from `now` to the next midnight in Japan (always positive). */
export const msUntilJstMidnight = (now: number = Date.now()): number =>
  (Math.floor((now + JST_OFFSET_MS) / DAY_MS) + 1) * DAY_MS -
  JST_OFFSET_MS -
  now;

/** `date` shifted so its UTC fields read as the wall clock in Japan. */
export const toJst = (date: Date): Date =>
  new Date(date.getTime() + JST_OFFSET_MS);

/** The calendar date in Japan at `now`, as `YYYY-MM-DD`. */
export const jstDate = (now: Date = new Date()): string =>
  toJst(now).toISOString().slice(0, 10);

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** The YYYY-MM-DD date `days` after `date`. */
export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real YYYY-MM-DD calendar date (no 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const [, y, mo, d] = m.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === mo - 1 &&
    date.getUTCDate() === d
  );
}
