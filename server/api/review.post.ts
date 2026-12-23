import { z } from "zod";
import { notFound, ok } from "../utils/api-response";
import { openDateSchema } from "../utils/http-query";
import { readJson } from "../utils/owner-body";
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

/** Saves the owner's answer to one word. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const answer = await readJson(
    event,
    answerSchema,
    "Send an id, a date and a grade.",
  );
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
