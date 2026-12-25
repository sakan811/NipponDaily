import { REVIEW_RETRY_GAP } from "~~/shared/limits";

/** The day's new cards spread evenly among the due ones, a due one first, so
 *  a set is not all recall and then all new. */
export function mixIn<T>(due: readonly T[], fresh: readonly T[]): T[] {
  const mixed: T[] = [];
  let next = 0;
  due.forEach((card, i) => {
    mixed.push(card);
    const by = Math.floor(((i + 1) * fresh.length) / due.length);
    while (next < by) mixed.push(fresh[next++]!);
  });
  return [...mixed, ...fresh.slice(next)];
}

/** The queue once its first card was missed: the card comes again after a few
 *  others, or at the end of a shorter queue. */
export const retrySoon = <T>([top, ...rest]: readonly T[]): T[] =>
  top === undefined
    ? []
    : [
        ...rest.slice(0, REVIEW_RETRY_GAP),
        top,
        ...rest.slice(REVIEW_RETRY_GAP),
      ];
