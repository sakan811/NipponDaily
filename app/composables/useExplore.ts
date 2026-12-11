import { toValue, type MaybeRefOrGetter } from "vue";
import type {
  ExploreFilters,
  ExplorePayload,
  PatternsPayload,
} from "~~/types/index";
import { queryFromFilters } from "~~/shared/explore-query";
import { useApiData } from "./useApiData";
import { EXPLORE_PAGE_SIZE } from "~~/shared/limits";
import { ROUTES } from "~~/shared/routes";

/** GET /api/explore — `limit` open words in the `sort` order, matching `filters`,
 *  after the first `offset` of them; refetches when any of them changes. */
export function useExplore<R = ExplorePayload>(
  filters: MaybeRefOrGetter<ExploreFilters>,
  limit: MaybeRefOrGetter<number> = EXPLORE_PAGE_SIZE,
  /** Keeps only what the page reads, so the server-rendered payload stays small. */
  transform?: (payload: ExplorePayload) => R,
  /** How many of the sorted matches to skip (a set of Learn's deck). */
  offset: MaybeRefOrGetter<number> = 0,
) {
  const { data, ...rest } = useApiData<ExplorePayload, R>({
    transform,
    key: () =>
      `explore:${JSON.stringify(toValue(filters))}:${toValue(limit)}${toValue(offset) ? `:${toValue(offset)}` : ""}${transform ? ":slim" : ""}`,
    path: ROUTES.explore,
    query: () => ({
      ...queryFromFilters(toValue(filters)),
      // The server's default is one page, so only another size is asked for.
      ...(toValue(limit) !== EXPLORE_PAGE_SIZE
        ? { limit: String(toValue(limit)) }
        : {}),
      ...(toValue(offset) > 0 ? { offset: String(toValue(offset)) } : {}),
    }),
    label: "explore",
    failed: "Failed to load the words. Please try again.",
    errors: {
      400: "Those filters aren't valid.",
      404: "No words to explore yet.",
    },
  });
  return { result: data, ...rest };
}

/** GET /api/patterns — counts across every open word. */
export function usePatterns() {
  const { data, ...rest } = useApiData<PatternsPayload>({
    key: "patterns",
    path: ROUTES.patterns,
    label: "patterns",
    failed: "Failed to load the patterns. Please try again.",
  });
  return { patterns: data, ...rest };
}

/** Whether the router must leave the scroll alone on arriving at Explore: a
 *  Back to a scrolled list, which the page puts back itself once the cards are
 *  on screen (restoring it sooner would clamp to a list that is still short). */
export const keepsScroll = (): boolean =>
  typeof history !== "undefined" &&
  ((history.state as { explore?: { y?: number } } | null)?.explore?.y ?? 0) > 0;

/**
 * The Explore address a reader left for a word, so the word page's way back
 * leads to those results instead of plain /explore. Held in memory only, in the
 * browser: the server never sets it, so a shared link or a first server render
 * gets the plain address, and a reload forgets it.
 */
let leftExplore: string | null = null;

export const rememberExplorePath = (path: string): void => {
  if (typeof window !== "undefined") leftExplore = path;
};

/** The remembered address, once: a later visit that did not come from Explore
 *  finds nothing. */
export const takeExplorePath = (): string | null => {
  const path = leftExplore;
  leftExplore = null;
  return path;
};
