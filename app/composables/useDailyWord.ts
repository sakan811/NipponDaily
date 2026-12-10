import { toValue, type MaybeRefOrGetter } from "vue";
import type { DailyWordPayload } from "~~/types/index";
import { useApiData } from "./useApiData";
import { ROUTES } from "~~/shared/routes";
import { isValidIsoDate } from "~~/shared/jst";

/**
 * GET /api/daily-word — the home page's word of the day (no date) and the
 * per-date page. `level` picks today's word from one JLPT level. `date` may be a getter so the page follows its route param.
 */
export function useDailyWord(
  date?: MaybeRefOrGetter<string | undefined>,
  level?: MaybeRefOrGetter<string | undefined>,
) {
  const { data, ...rest } = useApiData<DailyWordPayload>({
    key: () =>
      `daily-word:${toValue(date) || "today"}:${toValue(level) || "all"}`,
    path: ROUTES.dailyWord,
    query: () => ({
      ...(toValue(date) ? { date: toValue(date) } : {}),
      ...(toValue(level) ? { level: toValue(level) } : {}),
    }),
    label: "daily word",
    failed: "Failed to load the word. Please try again.",
    errors: () => ({
      400:
        toValue(date) && !isValidIsoDate(toValue(date)!)
          ? "That isn't a real date."
          : "That day hasn't arrived yet.",
      404: toValue(level)
        ? `There is no ${toValue(level)} word yet.`
        : "There is no word for this day.",
    }),
  });
  return { payload: data, ...rest };
}
