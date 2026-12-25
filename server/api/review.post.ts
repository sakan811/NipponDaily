import { z } from "zod";
import { answerSchema } from "../utils/answer-schema";
import { badRequest, ok } from "../utils/api-response";
import { deckHolds } from "../utils/card-decks";
import { readJson } from "../utils/owner-body";
import { requireOwner } from "../utils/review-access";
import { readCard, saveReview } from "../utils/review-store";
import { REVIEW_GRADE_IDS, schedule } from "~~/shared/review";
import { todayJst } from "~~/shared/words";
import type { ReviewSaved } from "~~/types/index";

const gradedSchema = answerSchema.extend({
  grade: z.enum(REVIEW_GRADE_IDS),
  /** Said to be known before the card was ever shown. */
  known: z.boolean().optional(),
});

/** Saves the owner's answer to one word, kanji or kana. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const answer = await readJson(
    event,
    gradedSchema,
    "Send an id, a deck, a card and a grade.",
  );
  const { deck, card: id } = answer;
  const today = todayJst();
  if (!deckHolds(deck, id, today)) throw badRequest("There is no such card.");

  let card = schedule(
    await readCard(config, deck, id),
    answer.grade,
    today,
    answer.known,
  );
  // A retry of an answer already saved: report where that one left the card.
  if (!(await saveReview(config, answer, card, today)))
    card = (await readCard(config, deck, id)) ?? card;

  const saved: ReviewSaved = { card: id, again: card.dueOn <= today };
  return ok(saved);
});
