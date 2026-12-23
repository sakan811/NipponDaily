import type { ReviewWord, WordEntry } from "~~/types/index";

/** The fields of an entry a review card or the progress page shows. */
export const reviewWordOf = ({
  date,
  term,
  kana,
  meaning,
  level,
}: WordEntry): ReviewWord => ({ date, term, kana, meaning, level });
