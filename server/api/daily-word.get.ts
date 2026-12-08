import { z } from "zod";
import { notFound, ok } from "../utils/api-response";
import { openDateSchema, parseQuery } from "../utils/http-query";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  entryForDate,
  lapEntryForDate,
  levelEntryForDate,
  payloadFor,
  todayJst,
} from "~~/shared/words";

const dailyWordQuerySchema = z.object({
  date: openDateSchema
    .nullable()
    .optional()
    .transform((val) => val || undefined),
  level: z.enum(JLPT_LEVELS).optional(),
});

export default defineEventHandler((event) => {
  const { date: requestedDate, level } = parseQuery(
    event,
    dailyWordQuerySchema,
  );

  const today = todayJst();
  // ?level= picks today's word from that level's words alone (lap 1, as the
  // pool is only the words that have opened); it is a way to read today, so
  // it does not combine with ?date=.
  if (level) {
    if (requestedDate) {
      throw createError({
        statusCode: 400,
        statusMessage: "Bad Request",
        data: { error: "Use either date or level, not both" },
      });
    }
    const entry = levelEntryForDate(level, today);
    if (!entry) throw notFound(`There is no ${level} word yet.`);
    return ok(payloadFor(entry));
  }

  // No ?date= means "today's word". When the catalogue has run out the words
  // start again from the first (a lap), so the page is never empty and never
  // shows a word that has not opened. An explicit date must have its own entry
  // and is always on lap 1.
  const shown = requestedDate ? undefined : lapEntryForDate(today);
  const entry = requestedDate ? entryForDate(requestedDate) : shown?.entry;

  if (!entry) {
    throw notFound(
      requestedDate
        ? `There is no word for ${requestedDate}.`
        : "The first word has not opened yet.",
    );
  }

  return ok(payloadFor(entry, shown?.lap));
});
