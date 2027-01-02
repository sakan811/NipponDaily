import { computed, onMounted, ref, shallowRef, watch } from "vue";
import { useRequestEvent, useState } from "#app";
import { cardOf, deckOf } from "../utils/review-item";
import { mixIn, retrySoon } from "../utils/session";
import { troubleOf, type ReviewTrouble } from "../utils/review-trouble";
import type { CardDeck, ReviewGrade } from "~~/shared/review";
import { ROUTES } from "~~/shared/routes";
import { withAnswer, type Streak } from "~~/shared/streak";
import type {
  ApiResponse,
  ReviewItem,
  ReviewPayload,
  ReviewSaved,
  ReviewUndone,
  SavedMixUp,
} from "~~/types/index";

/**
 * Whether this server has the reviews set up. The server says so with
 * every page (`server/middleware/reviews.ts`), so the Learn page knows without
 * asking; it is the same for everyone, and says nothing of who is reading.
 */
export const useReviewsOn = () =>
  useState<boolean>(
    "reviews-on",
    () => useRequestEvent()?.context.reviewsOn === true,
  );

/**
 * The day's reviews, one deck at a time: the cards left to ask,
 * and saving an answer.
 * Fetched in the browser only, never while the server renders, so the page's
 * HTML holds none of them and is the same for everyone.
 */
export function useReviews(
  deck: () => CardDeck,
  /** Where new cards come from (a level, a school grade or a script), or that
   *  the weakest cards, or a few due ones, are asked for instead. */
  pick: () => Record<string, string | undefined>,
) {
  const loading = ref(true);
  const trouble = ref<ReviewTrouble | null>(null);
  const queue = ref<ReviewItem[]>([]);
  /** Cards to draw wrong choices from: the session's own, and some others. */
  const pool = ref<ReviewItem[]>([]);
  const done = ref(0);
  /** The day's cards this set does not hold, due and new. */
  const later = ref(0);
  /** How many cards were due when the set was dealt, and those it left out. */
  const dueCount = ref(0);
  const laterDue = ref(0);
  const nextInDays = ref<number>();
  /** How many cards each deck has left today, as far as it is known. */
  const left = ref<Partial<Record<CardDeck, number>>>({});
  /** How many of the set's answers were right. */
  const knew = ref(0);
  const streak = ref<Streak | null>(null);
  const perDay = ref<number>();
  /** How many cards a revision would hold. */
  const weak = ref(0);
  /** The sentences some of the words can be left out of. */
  const sentences = ref<ReviewPayload["sentences"]>({});
  /** What the cards were mixed up with before, as the saved answers tell. */
  const mixUps = ref<ReviewPayload["mixUps"]>({});
  /** The new cards not shown yet: each is taught before it is asked. */
  const untaught = ref<readonly string[]>([]);
  /** The cards said to be known before they were shown. */
  let known: readonly string[] = [];
  /** The set's missed cards, each once, to look at again. */
  const missed = ref<ReviewItem[]>([]);
  const saving = ref<ReviewGrade | null>(null);
  const saveTrouble = ref<ReviewTrouble | null>(null);

  /** The answer that can be taken back, once the next card is on screen, and
   *  what puts the set back as it was before it. */
  const last = shallowRef<{ id: string; restore: () => void } | null>(null);
  const undoing = ref(false);
  const undoTrouble = ref<ReviewTrouble | "late" | null>(null);

  /** The cards on screen are not of the day's own, so its count stays. */
  let apart = false;
  /** The newest load; an older one that answers late is dropped. */
  let loads = 0;
  const load = async () => {
    const mine = ++loads;
    loading.value = true;
    trouble.value = null;
    saveTrouble.value = null;
    pending = undefined;
    sending = undefined;
    last.value = null;
    undoTrouble.value = null;
    try {
      const { data } = await $fetch<ApiResponse<ReviewPayload>>(ROUTES.review, {
        query: { deck: deck(), ...pick() },
        redirect: "error",
      });
      if (mine !== loads) return;
      queue.value = mixIn(data.due, data.fresh);
      pool.value = [...queue.value, ...data.others];
      dueCount.value = data.dueCount;
      laterDue.value = data.dueCount - data.due.length;
      later.value = laterDue.value + (data.heldNew ?? 0);
      nextInDays.value = data.nextInDays;
      // The server tells the deck's own number only beside a revision.
      apart = !!pick().revise;
      left.value = {
        ...data.elsewhere,
        ...(apart ? {} : { [deck()]: queue.value.length + later.value }),
      };
      streak.value = data.streak ?? null;
      perDay.value = data.newPerDay;
      weak.value = data.weak ?? 0;
      sentences.value = data.sentences ?? {};
      mixUps.value = data.mixUps ?? {};
      untaught.value = data.fresh.map(cardOf);
      known = [];
      missed.value = [];
      done.value = 0;
      knew.value = 0;
    } catch (error) {
      if (mine === loads) trouble.value = troubleOf(error);
    } finally {
      if (mine === loads) loading.value = false;
    }
  };
  onMounted(load);
  watch(() => JSON.stringify([deck(), pick()]), load);

  /** Whether the card on top is a new one, to be shown before it is asked. */
  const teaching = computed(() => {
    const top = queue.value[0];
    return !!top && untaught.value.includes(cardOf(top));
  });

  /** Leaves a new card that was shown: it is asked a few cards later, or at once
   *  when it is said to be known. Nothing is saved until it is answered. */
  const taught = (alreadyKnown = false) => {
    const top = queue.value[0];
    if (!top || !teaching.value) return;
    const card = cardOf(top);
    untaught.value = untaught.value.filter((c) => c !== card);
    if (alreadyKnown) known = [...known, card];
    else queue.value = retrySoon(queue.value);
  };

  /** The answer being sent: a retry repeats its id, so it is counted once. A
   *  changed answer is another one: the first may have been saved unheard. */
  let sending:
    | {
        id: string;
        deck: CardDeck;
        card: string;
        grade: ReviewGrade;
        known?: true;
        mixUp?: SavedMixUp;
      }
    | undefined;
  /** The outcome saved for the card on top, waiting for `advance()`. */
  let pending:
    | {
        card: string;
        again: boolean;
        undo: { id: string; restore: () => void };
      }
    | undefined;
  /** An in-flight save promise, so `advance()` can wait for it. */
  let savingPromise: Promise<boolean> | undefined;
  /** The card that save is for. */
  let savingCard = "";

  const advance = () => {
    const top = queue.value[0];
    if (!top || !pending || pending.card !== cardOf(top)) return false;
    const { again, undo: taken } = pending;
    pending = undefined;
    last.value = taken;
    const rest = queue.value.slice(1);
    queue.value = again ? retrySoon(queue.value) : rest;
    if (!again && !apart)
      left.value = {
        ...left.value,
        [deck()]: queue.value.length + later.value,
      };
    done.value += 1;
    return true;
  };

  /** What puts the set back as it is now. */
  const keep = () => {
    const was = [queue, untaught, done, knew, left, missed, streak].map(
      (part) => [part, part.value] as const,
    );
    const wasKnown = known;
    return () => {
      for (const [part, value] of was) part.value = value;
      known = wasKnown;
    };
  };

  /** Saves an answer to the card on top. With `hold`, keeps the card on screen
   *  until `advance()` is called so the reader can see the answer first. */
  const save = async (
    grade: ReviewGrade,
    hold = false,
    mixUp?: SavedMixUp,
  ): Promise<boolean> => {
    const top = queue.value[0];
    if (!top) return false;
    const card = cardOf(top);
    if (undoing.value) return false;
    if (pending?.card === card) return hold ? true : advance();
    if (savingPromise) {
      if (savingCard === card) return savingPromise;
      // One from the deck just left: this answer goes out after it.
      await savingPromise;
      const now = queue.value[0];
      return now && cardOf(now) === card ? save(grade, hold, mixUp) : false;
    }
    const mine = loads;
    if (sending?.card !== card || sending.grade !== grade)
      sending = {
        id: crypto.randomUUID(),
        deck: deckOf(top),
        card,
        grade,
        ...(known.includes(card) ? { known: true } : {}),
        ...(mixUp && { mixUp }),
      };
    saving.value = grade;
    saveTrouble.value = null;
    undoTrouble.value = null;
    const { id } = sending;
    const task = (async () => {
      try {
        const { data } = await $fetch<ApiResponse<ReviewSaved>>(ROUTES.review, {
          method: "POST",
          body: sending,
          redirect: "error",
        });
        sending = undefined;
        if (mine !== loads) return false;
        // Only the newest answer can be taken back.
        last.value = null;
        pending = { card, again: data.again, undo: { id, restore: keep() } };
        const right = grade !== "again";
        knew.value += Number(right);
        if (!right && !missed.value.some((m) => cardOf(m) === card))
          missed.value = [...missed.value, top];
        if (streak.value) streak.value = withAnswer(streak.value, right);
        if (!hold) advance();
        return true;
      } catch (error) {
        if (mine === loads) saveTrouble.value = troubleOf(error);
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
   *  "again" comes back a few cards later. False when it was not saved. */
  const answer = (grade: ReviewGrade): Promise<boolean> => save(grade, false);

  /** Saves the answer, with what a wrong one was mixed up with, while keeping
   *  the current card visible until `advance`. */
  const record = (grade: ReviewGrade, mixUp?: SavedMixUp): Promise<boolean> =>
    save(grade, true, mixUp);

  /** Takes the last answer back: the database forgets it, and its card is on
   *  top again, not answered yet. False when the answer stays. */
  const undo = async (): Promise<boolean> => {
    const was = last.value;
    if (!was || saving.value || undoing.value) return false;
    const mine = loads;
    undoing.value = true;
    undoTrouble.value = null;
    try {
      const { data } = await $fetch<ApiResponse<ReviewUndone>>(ROUTES.undo, {
        method: "POST",
        body: { id: was.id },
        redirect: "error",
      });
      if (mine !== loads) return false;
      last.value = null;
      if (!data.undone) {
        undoTrouble.value = "late";
        return false;
      }
      saveTrouble.value = null;
      was.restore();
      return true;
    } catch (error) {
      if (mine === loads) undoTrouble.value = troubleOf(error);
      return false;
    } finally {
      undoing.value = false;
    }
  };

  return {
    canUndo: computed(
      () => !!last.value && !saving.value && !saveTrouble.value,
    ),
    undo,
    undoing,
    undoTrouble,
    loading,
    trouble,
    item: computed(() => queue.value[0]),
    pool,
    done,
    total: computed(() => done.value + queue.value.length),
    later,
    dueCount,
    laterDue,
    nextInDays,
    left,
    knew,
    streak,
    perDay,
    weak,
    sentences,
    mixUps,
    teaching,
    taught,
    missed,
    saving,
    saveTrouble,
    load,
    answer,
    record,
    advance,
  };
}
