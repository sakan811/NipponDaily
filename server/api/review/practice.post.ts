import { z } from "zod";
import { answerSchema } from "../../utils/answer-schema";
import { badRequest, ok } from "../../utils/api-response";
import { readJson } from "../../utils/owner-body";
import { deckHolds } from "../../utils/card-decks";
import { requireOwner } from "../../utils/review-access";
import { savePractice } from "../../utils/review-store";
import { DAY_MS, jstDate } from "~~/shared/jst";
import { PRACTICE_WAIT_DAYS } from "~~/shared/limits";
import { todayJst } from "~~/shared/words";
import type { PracticeSaved } from "~~/types/index";

const practiceSchema = answerSchema.extend({
  knew: z.boolean(),
  /** For how many milliseconds it waited to be sent. A length of time, as the
   *  reader's clock may be wrong. */
  waited: z
    .number()
    .int()
    .min(0)
    .max(PRACTICE_WAIT_DAYS * DAY_MS)
    .default(0),
});

/** Saves an answer to one free flashcard, for the day it was given. It never
 *  touches the review schedule. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const answer = await readJson(
    event,
    practiceSchema,
    "Send an id, a deck, a card and whether it was known.",
  );
  const today = todayJst();
  if (!deckHolds(answer.deck, answer.card, today))
    throw badRequest("There is no such card.");
  const given = new Date(Date.now() - answer.waited);
  const date = jstDate(given);
  // Today's answers are dated by the database, so they are saved also before
  // the migration that lets an answer bring its time.
  await savePractice(config, answer, date < today ? given : undefined);
  const saved: PracticeSaved = { saved: true, date };
  return ok(saved);
});
