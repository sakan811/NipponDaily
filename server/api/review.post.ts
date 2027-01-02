import { z } from "zod";
import { answerSchema } from "../utils/answer-schema";
import { badRequest, ok } from "../utils/api-response";
import { deckHolds } from "../utils/card-decks";
import { readJson } from "../utils/owner-body";
import { requireOwner } from "../utils/review-access";
import { readCard, readRecall, saveReview } from "../utils/review-store";
import { MAX_CHOICE_LENGTH } from "~~/shared/limits";
import { REVIEW_GRADE_IDS, recallPace, schedule } from "~~/shared/review";
import { todayJst } from "~~/shared/words";
import type { ReviewSaved } from "~~/types/index";

const choiceText = z.string().min(1).max(MAX_CHOICE_LENGTH);
const gradedSchema = answerSchema.extend({
  grade: z.enum(REVIEW_GRADE_IDS),
  /** Said to be known before the card was ever shown. */
  known: z.boolean().optional(),
  /** What a wrong choice was picked for. A help for later: one that cannot be
   *  read is left out, and the answer still saved. */
  mixUp: z
    .object({
      side: choiceText,
      right: choiceText,
      wrong: choiceText,
      of: choiceText.optional(),
    })
    .optional()
    .catch(undefined),
});

/** Saves an answer to one word, kanji or kana. */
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

  const [before, recall] = await Promise.all([
    readCard(config, deck, id),
    // A miss starts the days over, whatever the memory is like.
    answer.grade === "again" ? null : readRecall(config, deck),
  ]);
  let card = schedule(
    before,
    answer.grade,
    today,
    answer.known,
    recall ? recallPace(recall) : 1,
  );
  // A retry of an answer already saved: report where that one left the card.
  if (!(await saveReview(config, answer, card, today)))
    card = (await readCard(config, deck, id)) ?? card;

  const saved: ReviewSaved = { card: id, again: card.dueOn <= today };
  return ok(saved);
});
