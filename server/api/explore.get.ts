import { z } from "zod";
import { ok } from "../utils/api-response";
import { exploreFilterShape, filtersOf } from "../utils/explore-filters";
import { parseQuery } from "../utils/http-query";
import { exploreWords } from "~~/shared/explore";
import { EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT } from "~~/shared/limits";
import { todayJst } from "~~/shared/words";

const exploreQuerySchema = z.object({
  ...exploreFilterShape,
  // An empty value means the default page, like the filters. Past the
  // maximum is a 400, the same as any other value the API does not accept.
  limit: z
    .union([
      z.literal(""),
      z.coerce.number().int().min(1).max(MAX_EXPLORE_LIMIT),
    ])
    .optional()
    .transform((n) => n || EXPLORE_PAGE_SIZE),
  // How many of the sorted matches to skip: a whole number from 0, so a long
  // list can be read in sets. Empty means 0, like the filters.
  offset: z
    .union([z.literal(""), z.coerce.number().int().min(0)])
    .optional()
    .transform((n) => n || 0),
});

export default defineEventHandler((event) => {
  const parsed = parseQuery(event, exploreQuerySchema);

  // Only open days are ever searched, so an upcoming word cannot be found early.
  return ok(
    exploreWords(filtersOf(parsed), todayJst(), parsed.limit, parsed.offset),
  );
});
