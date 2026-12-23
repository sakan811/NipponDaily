import { z } from "zod";
import { ok } from "../utils/api-response";
import { exploreFilterShape } from "../utils/explore-filters";
import { parseQuery } from "../utils/http-query";
import { requireOwner } from "../utils/review-access";
import { readState } from "../utils/review-store";
import { daysBetween } from "~~/shared/jst";
import { REVIEW_NEW_PER_DAY, REVIEW_SESSION_LIMIT } from "~~/shared/limits";
import { entryForDate, openWords, todayJst } from "~~/shared/words";
import type { ReviewPayload, ReviewWord, WordEntry } from "~~/types/index";

const reviewQuerySchema = z.object({ level: exploreFilterShape.level });

const wordOf = ({
  date,
  term,
  kana,
  meaning,
  level,
}: WordEntry): ReviewWord => ({ date, term, kana, meaning, level });

/** Today's reviews, for the owner alone. The level picks the new words only: a
 *  word already begun comes back whatever its level. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const { level } = parseQuery(event, reviewQuerySchema);

  const today = todayJst();
  const state = await readState(config, today, REVIEW_SESSION_LIMIT);
  const seen = new Set(state.seen);
  const room = Math.max(0, REVIEW_NEW_PER_DAY - state.introducedToday);

  const payload: ReviewPayload = {
    due: state.due.flatMap((date) => {
      const entry = entryForDate(date);
      return entry ? [wordOf(entry)] : [];
    }),
    fresh: openWords(today)
      .filter((e) => !seen.has(e.date) && (!level || level.includes(e.level)))
      .slice(0, room)
      .map(wordOf),
    dueCount: state.dueCount,
    nextInDays: state.nextDue ? daysBetween(today, state.nextDue) : undefined,
  };
  return ok(payload);
});
