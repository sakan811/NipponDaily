import { z } from "zod";
import { MAX_CARD_LENGTH } from "~~/shared/limits";
import { CARD_DECKS } from "~~/shared/review";

/** What every saved answer names, in the reviews and in free practice: an id of
 *  its own (a repeated one changes nothing), the deck and the card. */
export const answerSchema = z.object({
  id: z.uuid(),
  deck: z.enum(CARD_DECKS),
  card: z.string().min(1).max(MAX_CARD_LENGTH),
});

/** What names an answer already saved. */
export const answerIdSchema = answerSchema.pick({ id: true });
