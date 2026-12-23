import { z } from "zod";
import { badRequest, notFound, ok } from "../utils/api-response";
import { openDateSchema } from "../utils/http-query";
import { requireOwner } from "../utils/review-access";
import { readCard, saveReview } from "../utils/review-store";
import { REVIEW_GRADE_IDS, schedule } from "~~/shared/review";
import { entryForDate, todayJst } from "~~/shared/words";
import type { ReviewSaved } from "~~/types/index";

const answerSchema = z.object({
  id: z.uuid(),
  date: openDateSchema,
  grade: z.enum(REVIEW_GRADE_IDS),
});

/** Saves the owner's answer to one word. Only JSON is read: another site cannot
 *  send that with the owner's sign-in without asking first, and is never told yes. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const type = getRequestHeader(event, "content-type") ?? "";
  if (!/^application\/json\b/i.test(type)) throw badRequest("Send JSON.");
  const parsed = answerSchema.safeParse(await readBody(event));
  if (!parsed.success) throw badRequest("Send an id, a date and a grade.");
  const answer = parsed.data;
  if (!entryForDate(answer.date))
    throw notFound("There is no word for that date.");

  const today = todayJst();
  let card = schedule(await readCard(config, answer.date), answer.grade, today);
  // A retry of an answer already saved: report where that one left the word.
  if (!(await saveReview(config, answer, card, today)))
    card = (await readCard(config, answer.date)) ?? card;

  const saved: ReviewSaved = { date: answer.date, again: card.dueOn <= today };
  return ok(saved);
});
