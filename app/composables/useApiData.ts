import { computed, ref, toValue } from "vue";
import {
  setResponseStatus,
  useAsyncData,
  useRequestEvent,
  useState,
} from "#app";
import { keepAnswer, keptAnswer } from "../utils/kept-answers";
import { jstDate } from "~~/shared/jst";
import type { ApiResponse } from "~~/types/index";

/**
 * Shared fetch plumbing for the pages that read the catalogue. Everything here
 * goes through `useAsyncData`, so the server renders the page with its data
 * already in it (crawlers and link previews see the word, not a skeleton) and
 * the browser reuses that payload instead of fetching again, on Back too
 * (`app/utils/kept-answers.ts`).
 */

/** A readable message for a failed fetch; `notFound` is what a 404/400 means
 *  for this particular page. */
function describeError(
  err: unknown,
  notFound: { 400?: string; 404?: string },
  fallback: string,
): string {
  const status = (err as { statusCode?: number } | null)?.statusCode;
  if (status === 404 && notFound[404]) return notFound[404];
  if (status === 400 && notFound[400]) return notFound[400];
  return fallback;
}

/** Runs a fetch for `useAsyncData`; when a page fetch fails during server
 *  rendering, the HTTP response becomes a 404 so a missing or not-yet-open day
 *  is never indexed as a normal page. Any other failure is logged. */
export async function fetchPage<T>(
  nuxtApp: Parameters<typeof useRequestEvent>[0],
  load: () => Promise<ApiResponse<T>>,
  label: string,
  quiet = false,
): Promise<T | null> {
  try {
    const response = await load();
    return response?.data ?? null;
  } catch (err: unknown) {
    // A supplementary read: a failure is an empty answer, not a page error.
    if (quiet) return null;
    const status = (err as { statusCode?: number } | null)?.statusCode;
    if (status === 400 || status === 404) {
      // Asking for what is not there (a crawler's `/parts/null`, a day not yet
      // open) is the visitor's mistake, not the server's, so it is not logged.
      if (import.meta.server) {
        const event = useRequestEvent(nuxtApp);
        if (event) setResponseStatus(event, 404);
      }
    } else {
      console.error(`Error fetching ${label}:`, (err as Error)?.message ?? err);
    }
    throw err;
  }
}

type ErrorMessages = { 400?: string; 404?: string };

export interface ApiDataOptions<T = unknown, R = T> {
  /** The `useAsyncData` key; a getter makes the data follow whatever it reads. */
  key: string | (() => string);
  /** The endpoint, e.g. `/api/part`. */
  path: string;
  /** The query string's fields, read on every fetch. Without it `$fetch` gets no options. */
  query?: () => Record<string, unknown>;
  /** What the failure is called in the server log. */
  label: string;
  /** The message for a failure the page has no specific words for. */
  failed?: string;
  /** Specific messages for a `404` and a `400`. */
  errors?: ErrorMessages | (() => ErrorMessages);
  /** A supplementary read: a failure resolves to null, with no log and no
   *  `404` during server rendering, so it never turns the page into an error. */
  quiet?: boolean;
  /** When it returns true no request is made and the data stays null. */
  skip?: () => boolean;
  /** Reduces the payload before it is stored, so the page's server-rendered
   *  data (`__NUXT_DATA__`) carries only what the page reads. */
  transform?: (data: T) => R;
}

/**
 * One endpoint read through `useAsyncData`: the payload (or null), whether it
 * is pending, a message when it failed, the `day` it is from, and `refresh`. A failure during server
 * rendering turns the HTTP response into a `404` (see `fetchPage`).
 */
export function useApiData<T, R = T>(options: ApiDataOptions<T, R>) {
  /** The day in Japan the server drew the page on: a browser's clock may
   *  already be past a midnight the server had not reached. */
  const drawnOn = useState("drawn-on", () => jstDate());
  /** The day of the answer on screen, by the server's clock. */
  const day = ref(drawnOn.value);

  /** Asks the endpoint, reduces the answer and, in the browser, keeps it. */
  const ask = async (
    nuxtApp: Parameters<typeof fetchPage>[0],
  ): Promise<R | null> => {
    if (options.skip?.()) return null;
    const key = toValue(options.key);
    let answeredOn = jstDate();
    const answer = await fetchPage<T>(
      nuxtApp,
      async () => {
        const response = await (options.query
          ? $fetch<ApiResponse<T>>(options.path, { query: options.query() })
          : $fetch<ApiResponse<T>>(options.path));
        if (response?.timestamp)
          answeredOn = jstDate(new Date(response.timestamp));
        return response;
      },
      options.label,
      options.quiet,
    );
    const value =
      answer && options.transform
        ? options.transform(answer)
        : (answer as R | null);
    if (import.meta.client) keepAnswer(key, value, answeredOn);
    day.value = answeredOn;
    return value;
  };

  const { data, error, status, refresh } = useAsyncData(options.key, ask, {
    getCachedData: (key, nuxtApp, { cause }) => {
      if (nuxtApp.isHydrating) {
        const sent = nuxtApp.payload.data[key];
        if (import.meta.client) keepAnswer(key, sent, drawnOn.value);
        return sent;
      }
      // Asked for again on purpose: a retry, or a new day.
      if (import.meta.server || cause !== "initial") return undefined;
      const kept = keptAnswer<R>(key);
      if (kept !== undefined) day.value = jstDate();
      return kept;
    },
  });

  return {
    data: computed(() => data.value ?? null),
    day,
    loading: computed(() => status.value === "pending"),
    error: computed(() =>
      error.value
        ? describeError(
            error.value,
            (typeof options.errors === "function"
              ? options.errors()
              : options.errors) ?? {},
            options.failed ?? "Failed to load this. Please try again.",
          )
        : null,
    ),
    /** True when the failure was a 400/404: the thing asked for is not there,
     *  so trying again cannot help. */
    notFound: computed(() => {
      const status = (error.value as { statusCode?: number } | null)
        ?.statusCode;
      return status === 400 || status === 404;
    }),
    refresh: async (): Promise<void> => {
      await refresh();
    },
  };
}
