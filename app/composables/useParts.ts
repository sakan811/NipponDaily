import { computed, toValue, type MaybeRefOrGetter } from "vue";
import type {
  PartDetail,
  PartSummary,
  PartsIndexPayload,
  RelatedPayload,
} from "~~/types/index";
import { useApiData } from "./useApiData";
import { ROUTES } from "~~/shared/routes";
import { isValidIsoDate } from "~~/shared/jst";

/** One part as the page's payload keeps it: `[text, count, ...readings]`. The
 *  readings are shown only for a part seen more than once, so a part seen once
 *  carries none. Rows, not objects, keep the server-rendered data
 *  (`__NUXT_DATA__`) small. */
type PartRow = [string, number, ...string[]];

/** GET /api/parts — every morpheme shown by an open word. */
export function usePartsIndex() {
  const { data, ...rest } = useApiData<PartsIndexPayload, PartRow[]>({
    key: "parts-index",
    transform: ({ parts }) =>
      parts.map((p): PartRow => [
        p.text,
        p.count,
        ...(p.count > 1 ? p.readings : []),
      ]),
    path: ROUTES.parts,
    label: "parts index",
    failed: "Failed to load the parts. Please try again.",
  });
  const index = computed<PartsIndexPayload | null>(() =>
    data.value
      ? {
          parts: data.value.map(([text, count, ...readings]): PartSummary => ({
            text,
            count,
            readings,
          })),
        }
      : null,
  );
  return { index, ...rest };
}

/** GET /api/part?text= — one morpheme and every open word that shows it. */
export function usePart(text: MaybeRefOrGetter<string>) {
  const { data, ...rest } = useApiData<PartDetail>({
    key: () => `part:${toValue(text)}`,
    path: ROUTES.part,
    query: () => ({ text: toValue(text) }),
    label: "part",
    failed: "Failed to load this part. Please try again.",
    errors: {
      400: "No word has been taken apart into this part yet.",
      404: "No word has been taken apart into this part yet.",
    },
  });
  return { part: data, ...rest };
}

/** GET /api/related?date= — open words that resemble one entry. Supplementary:
 *  the page shows the row only when it loads, so a failure is not an error state. */
export function useRelatedWords(date: MaybeRefOrGetter<string>) {
  // quiet: a failure here must never turn the whole page into a 404.
  const { data } = useApiData<RelatedPayload>({
    key: () => `related:${toValue(date)}`,
    path: ROUTES.related,
    query: () => ({ date: toValue(date) }),
    label: "related words",
    quiet: true,
    skip: () => !isValidIsoDate(toValue(date)),
  });

  return { related: data };
}
