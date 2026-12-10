import { z } from "zod";
import {
  PITCH_KEY_IDS,
  PROCESS_KEY_IDS,
  splitList,
} from "~~/shared/explore-query";
import { MAX_PART_LENGTH, MAX_QUERY_LENGTH } from "~~/shared/limits";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  EXPLORE_SORT_IDS,
  FREQUENCY_IDS,
  POS_GROUP_IDS,
  STRATUM_KEYS,
  keptSort,
} from "~~/shared/word-labels";
import type { ExploreFilters, ExploreSort } from "~~/types/index";

/**
 * The Explore filters as an API accepts them, shared by every endpoint that
 * filters words (`/api/explore`) so a filter means one thing everywhere.
 */

/** An empty value (`?level=`) means "no filter", the way a cleared form field sends it. */
const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z
    .union([z.literal(""), schema])
    .nullable()
    .optional()
    .transform((val) => val || undefined);

/** One or more choices, `?process=rendaku,compound`. An empty list means "no filter". */
const choices = <T extends string>(values: readonly T[]) =>
  z
    .preprocess(
      (v) => (v === null || v === undefined ? [] : splitList(v)),
      z.array(z.enum(values as readonly [T, ...T[]])),
    )
    .transform((list) => (list.length ? list : undefined));

/** The filter fields of a query schema; spread it into the endpoint's own. */
export const exploreFilterShape = {
  q: optional(z.string().trim().max(MAX_QUERY_LENGTH)),
  level: choices(JLPT_LEVELS),
  stratum: choices(STRATUM_KEYS),
  process: choices(PROCESS_KEY_IDS),
  pos: choices(POS_GROUP_IDS),
  frequency: choices(FREQUENCY_IDS),
  pitch: choices(PITCH_KEY_IDS),
  part: optional(z.string().trim().max(MAX_PART_LENGTH)),
  // "any" is the default, so only "all" is kept in the echoed filters.
  match: optional(z.enum(["any", "all"])).transform((m) =>
    m === "all" ? m : undefined,
  ),
  // The order of the list, not a filter. Whether it is the default depends on
  // the search text, so `filtersOf` drops the default, like "any".
  sort: optional(z.enum(EXPLORE_SORT_IDS as [ExploreSort, ...ExploreSort[]])),
};

/** `fields` without the keys whose value is undefined. */
const defined = <T extends object>(fields: T): T =>
  Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  ) as T;

/** The filters of a parsed query, with the fields it left empty dropped. The
 *  parsed type comes from the schema, so a drift from `ExploreFilters` fails
 *  to compile here. */
export const filtersOf = (
  parsed: z.output<z.ZodObject<typeof exploreFilterShape>>,
): ExploreFilters =>
  defined({
    q: parsed.q,
    level: parsed.level,
    stratum: parsed.stratum,
    process: parsed.process,
    pos: parsed.pos,
    frequency: parsed.frequency,
    pitch: parsed.pitch,
    part: parsed.part,
    match: parsed.match,
    sort: keptSort(parsed.q, parsed.sort),
  });
