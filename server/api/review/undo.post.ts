import { answerIdSchema } from "../../utils/answer-schema";
import { ok } from "../../utils/api-response";
import { readJson } from "../../utils/owner-body";
import { requireOwner } from "../../utils/review-access";
import { undoReview } from "../../utils/review-store";
import type { ReviewUndone } from "~~/types/index";

/** Takes back the last answer to a card, which returns to where it stood. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const { id } = await readJson(event, answerIdSchema, "Send an answer's id.");
  const payload: ReviewUndone = { undone: await undoReview(config, id) };
  return ok(payload);
});
