import { z } from "zod";
import { ok } from "../utils/api-response";
import { exploreFilterShape } from "../utils/explore-filters";
import { parseQuery } from "../utils/http-query";
import { requireOwner } from "../utils/review-access";
import { reviewWordOf } from "../utils/review-word";
import { readState } from "../utils/review-store";
import { daysBetween } from "~~/shared/jst";
import {
  REVIEW_CHOICE_POOL,
  REVIEW_NEW_PER_DAY,
  REVIEW_SESSION_LIMIT,
} from "~~/shared/limits";
import { entryForDate, openWords, todayJst } from "~~/shared/words";
import type { ReviewPayload, WordEntry } from "~~/types/index";

const reviewQuerySchema = z.object({ level: exploreFilterShape.level });

/** Open words of the levels asked, spread over all of them, that are not asked
 *  themselves. */
function othersThan(asked: readonly WordEntry[], today: string): WordEntry[] {
  const dates = new Set(asked.map((e) => e.date));
  const levels = new Set(asked.map((e) => e.level));
  const rest = openWords(today).filter(
    (e) => levels.has(e.level) && !dates.has(e.date),
  );
  const every = Math.max(1, Math.floor(rest.length / REVIEW_CHOICE_POOL));
  return rest.filter((_, i) => i % every === 0).slice(0, REVIEW_CHOICE_POOL);
}

/** Today's reviews, for the owner alone. The level picks the new words only: a
 *  word already begun comes back whatever its level. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const { level } = parseQuery(event, reviewQuerySchema);

  const today = todayJst();
  const state = await readState(config, today, REVIEW_SESSION_LIMIT);
  const seen = new Set(state.seen);
  const room = Math.max(0, REVIEW_NEW_PER_DAY - state.introducedToday);

  const due = state.due.flatMap((date) => entryForDate(date) ?? []);
  const fresh = openWords(today)
    .filter((e) => !seen.has(e.date) && (!level || level.includes(e.level)))
    .slice(0, room);

  const payload: ReviewPayload = {
    due: due.map(reviewWordOf),
    fresh: fresh.map(reviewWordOf),
    dueCount: state.dueCount,
    nextInDays: state.nextDue ? daysBetween(today, state.nextDue) : undefined,
    others: othersThan([...due, ...fresh], today).map(reviewWordOf),
  };
  return ok(payload);
});
