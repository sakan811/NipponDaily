import { daysBetween } from "~~/shared/jst";
import { otherReadings } from "~~/shared/words";
import type { ReviewWord, WordEntry, WordExample } from "~~/types/index";

/** The fields of an entry a review card or the progress page shows. */
export const reviewWordOf = ({
  date,
  term,
  kana,
  meaning,
  level,
}: WordEntry): ReviewWord => ({
  date,
  term,
  kana,
  meaning,
  level,
  ...otherReadings({ term, kana }),
});

/** A sentence of the entry's own that can leave the word out: the word stands in
 *  it once and as its entry writes it, so any other word could be tried there.
 *  Another day brings another of them, where there are more. */
export function gapSentenceOf(
  { date, term, examples = [] }: WordEntry,
  today: string,
): WordExample | undefined {
  const fit = examples.filter(
    ({ ja, form }) => form === term && ja.split(term).length === 2,
  );
  return fit[daysBetween(date, today) % fit.length];
}
