import { ok } from "../utils/api-response";
import { coverageOf, summariseCatalogue } from "~~/shared/catalogue";
import { memoByDay } from "~~/shared/day-memo";
import { WORD_ENTRIES, openWords, todayJst } from "~~/shared/words";

/** The catalogue's facts as of one day: the same for every request that day. */
const catalogueOn = memoByDay(
  (today: string) => ({
    ...summariseCatalogue(
      WORD_ENTRIES.map((e) => e.date),
      today,
    ),
    coverage: coverageOf(openWords(today)),
  }),
  todayJst,
);

export default defineEventHandler(() => ok(catalogueOn()));
