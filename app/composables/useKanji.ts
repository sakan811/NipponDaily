import { computed, toValue, type MaybeRefOrGetter } from "vue";
import type {
  KanjiDetail,
  KanjiIndexPayload,
  KanjiSummary,
} from "~~/types/index";
import { useApiData } from "./useApiData";
import { ROUTES } from "~~/shared/routes";

/** One kanji as the page's payload keeps it: `[char, count, grade, shape]`, a
 *  grade of 0 and an empty shape meaning none. Rows, not objects, so the server-rendered data
 *  (`__NUXT_DATA__`) does not repeat three keys for every one of them. */
type KanjiRow = [string, number, number, string];

/** GET /api/kanji — every kanji an open word is written with. */
export function useKanjiIndex() {
  const { data, ...rest } = useApiData<KanjiIndexPayload, KanjiRow[]>({
    key: "kanji-index",
    transform: ({ kanji }) =>
      kanji.map((k): KanjiRow => [
        k.char,
        k.count,
        k.grade ?? 0,
        k.shape ?? "",
      ]),
    path: ROUTES.kanji,
    label: "kanji index",
    failed: "Failed to load the kanji. Please try again.",
  });
  const index = computed<KanjiIndexPayload | null>(() =>
    data.value
      ? {
          kanji: data.value.map(
            ([char, count, grade, shape]): KanjiSummary => ({
              char,
              count,
              ...(grade ? { grade } : {}),
              ...(shape ? { shape } : {}),
            }),
          ),
        }
      : null,
  );
  return { index, ...rest };
}

/** GET /api/kanji-detail?char= — one kanji and the open words written with it.
 *  Nothing is asked while `char` is empty: the kanji cards have none until
 *  their index is in, and a refused request would make the page a 404. */
export function useKanji(char: MaybeRefOrGetter<string>) {
  const { data, ...rest } = useApiData<KanjiDetail>({
    key: () => `kanji:${toValue(char)}`,
    path: ROUTES.kanjiDetail,
    query: () => ({ char: toValue(char) }),
    skip: () => !toValue(char),
    label: "kanji",
    failed: "Failed to load this kanji. Please try again.",
    errors: {
      400: "No word written with this kanji has opened yet.",
      404: "No word written with this kanji has opened yet.",
    },
  });
  return { kanji: data, ...rest };
}
