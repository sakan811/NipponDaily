import { computed, onMounted, ref, watch } from "vue";
import { useRequestEvent, useState } from "#app";
import { cardOf, deckOf } from "../utils/review-item";
import { troubleOf, type ReviewTrouble } from "../utils/review-trouble";
import type { CardDeck, ReviewGrade } from "~~/shared/review";
import { ROUTES } from "~~/shared/routes";
import type {
  ApiResponse,
  ReviewItem,
  ReviewPayload,
  ReviewSaved,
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

/**
 * The owner's reviews of the day, one deck at a time: the cards left to ask,
 * and saving an answer.
 * Fetched in the browser only, never while the server renders, so the page's
 * HTML holds nothing of the owner's and is the same for everyone.
 */
export function useReviews(
  deck: () => CardDeck,
  /** Where new cards come from: a level, a school grade or a script. */
  pick: () => Record<string, string | undefined>,
) {
  const loading = ref(true);
  const trouble = ref<ReviewTrouble | null>(null);
  const queue = ref<ReviewItem[]>([]);
  /** Cards to draw wrong choices from: the session's own, and some others. */
  const pool = ref<ReviewItem[]>([]);
  const done = ref(0);
  /** Due cards this session does not hold. */
  const later = ref(0);
  const nextInDays = ref<number>();
  /** How many cards each deck has left today, as far as it is known. */
  const left = ref<Partial<Record<CardDeck, number>>>({});
  const saving = ref<ReviewGrade | null>(null);
  const saveTrouble = ref<ReviewTrouble | null>(null);

  /** The newest load; an older one that answers late is dropped. */
  let run = 0;
  const load = async () => {
    const mine = ++run;
    loading.value = true;
    trouble.value = null;
    saveTrouble.value = null;
    pending = undefined;
    try {
      const { data } = await $fetch<ApiResponse<ReviewPayload>>(ROUTES.review, {
        query: { deck: deck(), ...pick() },
        redirect: "error",
      });
      if (mine !== run) return;
      queue.value = [...data.due, ...data.fresh];
      pool.value = [...queue.value, ...data.others];
      later.value = data.dueCount - data.due.length;
      nextInDays.value = data.nextInDays;
      left.value = {
        ...data.elsewhere,
        [deck()]: queue.value.length + later.value,
      };
      done.value = 0;
    } catch (error) {
      if (mine === run) trouble.value = troubleOf(error);
    } finally {
      if (mine === run) loading.value = false;
    }
  };
  onMounted(load);
  watch(() => JSON.stringify([deck(), pick()]), load);

  /** The answer being sent: a retry repeats its id, so it is counted once. */
  let sending: { id: string; deck: CardDeck; card: string } | undefined;
  /** The outcome saved for the card on top, waiting for `advance()`. */
  let pending: { card: string; again: boolean } | undefined;
  /** An in-flight save promise, so `advance()` can wait for it. */
  let savingPromise: Promise<boolean> | undefined;
  /** The card that save is for. */
  let savingCard = "";

  const advance = () => {
    const top = queue.value[0];
    if (!top || !pending || pending.card !== cardOf(top)) return false;
    const { again } = pending;
    pending = undefined;
    const rest = queue.value.slice(1);
    queue.value = again ? [...rest, top] : rest;
    if (!again)
      left.value = {
        ...left.value,
        [deck()]: queue.value.length + later.value,
      };
    done.value += 1;
    return true;
  };

  /** Saves an answer to the card on top. With `hold`, keeps the card on screen
   *  until `advance()` is called so the reader can see the answer first. */
  const save = async (grade: ReviewGrade, hold = false): Promise<boolean> => {
    const top = queue.value[0];
    if (!top) return false;
    const card = cardOf(top);
    if (pending?.card === card) return hold ? true : advance();
    if (savingPromise) {
      if (savingCard === card) return savingPromise;
      // One from the deck just left: this answer goes out after it.
      await savingPromise;
      const now = queue.value[0];
      return now && cardOf(now) === card ? save(grade, hold) : false;
    }
    const mine = run;
    if (sending?.card !== card)
      sending = { id: crypto.randomUUID(), deck: deckOf(top), card };
    saving.value = grade;
    saveTrouble.value = null;
    const task = (async () => {
      try {
        const { data } = await $fetch<ApiResponse<ReviewSaved>>(ROUTES.review, {
          method: "POST",
          body: { ...sending, grade },
          redirect: "error",
        });
        sending = undefined;
        if (mine !== run) return false;
        pending = { card, again: data.again };
        if (!hold) advance();
        return true;
      } catch (error) {
        if (mine === run) saveTrouble.value = troubleOf(error);
        return false;
      } finally {
        saving.value = null;
        savingPromise = undefined;
      }
    })();
    savingPromise = task;
    savingCard = card;
    return task;
  };

  /** Saves the answer to the card on top, then moves on; one answered
   *  "again" goes to the end. False when it was not saved. */
  const answer = (grade: ReviewGrade): Promise<boolean> => save(grade, false);

  /** Saves the answer while keeping the current card visible until `advance`. */
  const record = (grade: ReviewGrade): Promise<boolean> => save(grade, true);

  return {
    loading,
    trouble,
    item: computed(() => queue.value[0]),
    pool,
    done,
    total: computed(() => done.value + queue.value.length),
    later,
    nextInDays,
    left,
    saving,
    saveTrouble,
    load,
    answer,
    record,
    advance,
  };
}
