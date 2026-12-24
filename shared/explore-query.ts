/**
 * The Explore filters as they travel in a URL or an API query: one parameter
 * per filter, several choices joined by commas (`?process=rendaku,compound`).
 * Data-free on purpose, so the page, the API handler and the links that point
 * into Explore all read and write the same format.
 */
import type {
  ExploreFilters,
  ExploreMatch,
  PitchKey,
  WordProcess,
} from "~~/types/index";
import { PITCH_TYPES } from "../app/utils/pitch";
import type { PitchType } from "../app/utils/pitch";
import { JLPT_LEVELS } from "./jlpt";
import { PROGRESS_PATH } from "./nav";
import { ROUTES } from "./routes";
import { MAX_PART_LENGTH, MAX_QUERY_LENGTH } from "./limits";
import {
  defaultSortFor,
  EXPLORE_SORT_IDS,
  keptSort,
  FREQUENCY_IDS,
  POS_GROUP_IDS,
  STRATUM_KEYS,
  WORD_PROCESSES,
} from "./word-labels";

export const PROCESS_KEY_IDS = Object.keys(WORD_PROCESSES) as WordProcess[];
export const PITCH_KEY_IDS: PitchKey[] = [
  ...(Object.keys(PITCH_TYPES) as PitchType[]),
  "unstated",
];

/** The Explore filters as query parameters. */
export const EXPLORE_QUERY_KEYS = [
  "q",
  "level",
  "stratum",
  "process",
  "pos",
  "frequency",
  "pitch",
  "part",
  "match",
  "sort",
] as const;

/** The query parameters each path reads, by path. Anything else in the URL
 *  changes nothing, so the server drops it (`server/utils/page-query.ts`) and a
 *  path not listed takes none. The share image reads `date`. */
export const PAGE_QUERY_KEYS: Readonly<Record<string, readonly string[]>> = {
  "/": ["level"],
  "/explore": EXPLORE_QUERY_KEYS,
  "/learn": [...EXPLORE_QUERY_KEYS, "set", "view", "deck", "script", "grade"],
  "/kanji": ["q", "by"],
  "/parts": ["q"],
  [PROGRESS_PATH]: ["view"],
  [ROUTES.shareImage]: ["date"],
};

/** "a,b" (or ["a,b", "c"]) as a list; blanks and repeats dropped. */
export function splitList(value: unknown): string[] {
  const parts = (Array.isArray(value) ? value : [value])
    .filter((v): v is string => typeof v === "string")
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
  return [...new Set(parts)];
}

const only = <T extends string>(
  value: unknown,
  allowed: readonly string[],
): T[] | undefined => {
  const list = splitList(value).filter((v) => allowed.includes(v)) as T[];
  return list.length ? list : undefined;
};

const text = (value: unknown, max: number): string | undefined => {
  const s = (Array.isArray(value) ? value[0] : value) as unknown;
  if (typeof s !== "string") return undefined;
  // The cut can leave half of a character beyond the BMP (𠮟), which no address
  // can carry.
  return (
    s
      .trim()
      .slice(0, max)
      .replace(/[\uD800-\uDBFF]$/, "")
      .trim() || undefined
  );
};

/** The filter keys set in `filters`. The sort orders the list and is not a
 *  filter, so it is left out: a sort alone does not count as "a filter is active". */
export const activeFilterKeys = (filters: ExploreFilters): string[] =>
  Object.keys(filters).filter((key) => key !== "sort");

/** The filters in a query, keeping only values the API would accept, so a stale
 *  or hand-edited link opens the page rather than an error. */
export function filtersFromQuery(
  query: Record<string, unknown>,
): ExploreFilters {
  const match = text(query.match, 16);
  const sort = EXPLORE_SORT_IDS.find((id) => id === text(query.sort, 16));
  const q = text(query.q, MAX_QUERY_LENGTH);
  const filters: ExploreFilters = {
    q,
    level: only(query.level, JLPT_LEVELS),
    stratum: only(query.stratum, STRATUM_KEYS),
    process: only(query.process, PROCESS_KEY_IDS),
    pos: only(query.pos, POS_GROUP_IDS),
    frequency: only(query.frequency, FREQUENCY_IDS),
    pitch: only(query.pitch, PITCH_KEY_IDS),
    part: text(query.part, MAX_PART_LENGTH),
    match: match === "all" ? ("all" as ExploreMatch) : undefined,
    sort: keptSort(q, sort),
  };
  return Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== undefined),
  );
}

/** The query that carries `filters`: lists comma-joined, empty filters left out.
 *  `match` and `sort` are written only when they are not the default (the
 *  default sort depends on whether there is search text). */
export function queryFromFilters(
  filters: ExploreFilters,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length) out[key] = value.join(",");
    } else if (
      key === "sort"
        ? value !== defaultSortFor(!!filters.q)
        : key !== "match" || value !== "any"
    ) {
      out[key] = String(value);
    }
  }
  return out;
}
