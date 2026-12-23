import { computed, onMounted, ref, watch } from "vue";
import { REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import { useRequestEvent, useState } from "#app";
import type { ReviewGrade } from "~~/shared/review";
import { ROUTES } from "~~/shared/routes";
import type {
  ApiResponse,
  ReviewPayload,
  ReviewSaved,
  ReviewWord,
} from "~~/types/index";

/**
 * Whether this server has the owner's reviews set up. The server says so with
 * every page (`server/middleware/reviews.ts`), so the Learn page knows without
 * asking; it is the same for everyone, and says nothing of who is reading.
 */
export const useReviewsOn = () =>
  useState<boolean>(
    "reviews-on",
    () => useRequestEvent()?.context.reviewsOn === true,
  );

/** Why the reviews are not on screen: closed to this visitor (or not set up),
 *  signed out or offline, or the database behind them failed or refused the
 *  server's key. */
export type ReviewTrouble = "closed" | "unreachable" | "failed" | "refused";

function troubleOf(error: unknown): ReviewTrouble {
  const failure = error as {
    statusCode?: number;
    data?: { data?: { reason?: string } };
  } | null;
  const status = failure?.statusCode;
  if (status === 403 || status === 404) return "closed";
  if (failure?.data?.data?.reason === REVIEW_KEY_REFUSED) return "refused";
  // No status: offline, or the sign-in ran out and the request was sent to the
  // sign-in page, which a script may not follow.
  return status ? "failed" : "unreachable";
}

/**
 * The owner's reviews of the day: the words left to ask, and saving an answer.
 * Fetched in the browser only, never while the server renders, so the page's
 * HTML holds nothing of the owner's and is the same for everyone.
 */
export function useReviews(level: () => string | undefined) {
  const loading = ref(true);
  const trouble = ref<ReviewTrouble | null>(null);
  const queue = ref<ReviewWord[]>([]);
  const done = ref(0);
  /** Due words this session does not hold. */
  const later = ref(0);
  const nextInDays = ref<number>();
  const saving = ref<ReviewGrade | null>(null);
  const saveTrouble = ref<ReviewTrouble | null>(null);

  /** The newest load; an older one that answers late is dropped. */
  let run = 0;
  const load = async () => {
    const mine = ++run;
    loading.value = true;
    trouble.value = null;
    saveTrouble.value = null;
    try {
      const { data } = await $fetch<ApiResponse<ReviewPayload>>(ROUTES.review, {
        query: { level: level() },
        redirect: "error",
      });
      if (mine !== run) return;
      queue.value = [...data.due, ...data.fresh];
      later.value = data.dueCount - data.due.length;
      nextInDays.value = data.nextInDays;
      done.value = 0;
    } catch (error) {
      if (mine === run) trouble.value = troubleOf(error);
    } finally {
      if (mine === run) loading.value = false;
    }
  };
  onMounted(load);
  watch(level, load);

  /** The answer being sent: a retry repeats its id, so it is counted once. */
  let sending: { id: string; date: string } | undefined;

  /** Saves the answer to the word on top, then moves on; a word answered
   *  "again" goes to the end. False when it was not saved. */
  const answer = async (grade: ReviewGrade): Promise<boolean> => {
    const word = queue.value[0];
    if (!word || saving.value) return false;
    const mine = run;
    if (sending?.date !== word.date)
      sending = { id: crypto.randomUUID(), date: word.date };
    saving.value = grade;
    saveTrouble.value = null;
    try {
      const { data } = await $fetch<ApiResponse<ReviewSaved>>(ROUTES.review, {
        method: "POST",
        body: { ...sending, grade },
        redirect: "error",
      });
      sending = undefined;
      if (mine !== run) return false;
      const rest = queue.value.slice(1);
      queue.value = data.again ? [...rest, word] : rest;
      done.value += 1;
      return true;
    } catch (error) {
      if (mine === run) saveTrouble.value = troubleOf(error);
      return false;
    } finally {
      saving.value = null;
    }
  };

  return {
    loading,
    trouble,
    word: computed(() => queue.value[0]),
    done,
    total: computed(() => done.value + queue.value.length),
    later,
    nextInDays,
    saving,
    saveTrouble,
    load,
    answer,
  };
}
