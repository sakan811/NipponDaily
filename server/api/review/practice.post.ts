import { z } from "zod";
import { badRequest, ok } from "../../utils/api-response";
import { readJson } from "../../utils/owner-body";
import { deckHolds } from "../../utils/card-decks";
import { requireOwner } from "../../utils/review-access";
import { savePractice } from "../../utils/review-store";
import { CARD_DECKS } from "~~/shared/review";
import { todayJst } from "~~/shared/words";

const answerSchema = z.object({
  id: z.uuid(),
  deck: z.enum(CARD_DECKS),
  card: z.string().min(1).max(10),
  knew: z.boolean(),
});

/** Saves the owner's answer to one free flashcard. It never touches the review
 *  schedule. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const answer = await readJson(
    event,
    answerSchema,
    "Send an id, a deck, a card and whether it was known.",
  );
  if (!deckHolds(answer.deck, answer.card, todayJst()))
    throw badRequest("There is no such card.");
  await savePractice(config, answer);
  return ok({ saved: true });
});
