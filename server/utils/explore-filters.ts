import { z } from "zod";
import {
  PITCH_KEY_IDS,
  PROCESS_KEY_IDS,
  STRATUM_KEY_IDS,
  splitList,
} from "~~/shared/explore-query";
import { MAX_PART_LENGTH, MAX_QUERY_LENGTH } from "~~/shared/limits";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  DEFAULT_EXPLORE_SORT,
  EXPLORE_SORT_IDS,
  FREQUENCY_IDS,
  POS_GROUP_IDS,
} from "~~/shared/word-labels";
import type { ExploreFilters } from "~~/types/index";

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
const choices = <T extends [string, ...string[]]>(values: T) =>
  z
    .preprocess(
      (v) => (v === null || v === undefined ? [] : splitList(v)),
      z.array(z.enum(values)),
    )
    .transform((list) => (list.length ? list : undefined));

/** The filter fields of a query schema; spread it into the endpoint's own. */
export const exploreFilterShape = {
  q: optional(z.string().trim().max(MAX_QUERY_LENGTH)),
  level: choices(JLPT_LEVELS as unknown as [string, ...string[]]),
  stratum: choices(STRATUM_KEY_IDS as [string, ...string[]]),
  process: choices(PROCESS_KEY_IDS as [string, ...string[]]),
  pos: choices(POS_GROUP_IDS as [string, ...string[]]),
  frequency: choices(FREQUENCY_IDS as [string, ...string[]]),
  pitch: choices(PITCH_KEY_IDS as [string, ...string[]]),
  part: optional(z.string().trim().max(MAX_PART_LENGTH)),
  // "any" is the default, so only "all" is kept in the echoed filters.
  match: optional(z.enum(["any", "all"])).transform((m) =>
    m === "all" ? m : undefined,
  ),
  // The order of the list, not a filter. The default is left out, like "any".
  sort: optional(z.enum(EXPLORE_SORT_IDS as [string, ...string[]])).transform(
    (s) => (s === DEFAULT_EXPLORE_SORT ? undefined : s),
  ),
};

/** The filters of a parsed query, with the fields it left empty dropped. */
export const filtersOf = (parsed: Record<string, unknown>): ExploreFilters =>
  Object.fromEntries(
    Object.keys(exploreFilterShape)
      .filter((key) => parsed[key] !== undefined)
      .map((key) => [key, parsed[key]]),
  ) as ExploreFilters;
