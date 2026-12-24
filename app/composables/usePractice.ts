import { computed, onMounted, ref, watch } from "vue";
import { useState } from "#app";
import { useReviewsOn } from "./useReviews";
import { troubleOf, type ReviewTrouble } from "../utils/review-trouble";
import type { CardDeck } from "~~/shared/review";
import { ROUTES } from "~~/shared/routes";
import type { ApiResponse, PracticeToday } from "~~/types/index";

interface PracticeAnswer {
  /** Repeated by a retry, so an answer is counted once. */
  id: string;
  deck: CardDeck;
  card: string;
  knew: boolean;
}

/**
 * Whether the free cards save their answers, and the answers still to be sent.
 * They save for the owner alone: the server is asked who is there first, with
 * nothing in the question, so no one else's answer ever leaves the browser.
 * Kept in memory across the decks, and asked in the browser only.
 */
export function usePracticeSaving() {
  const reviewsOn = useReviewsOn();
  const saving = useState("practice-saving", () => false);
  /** Answers given today, once the server has said so. */
  const today = useState("practice-today", () => 0);
  const waiting = useState<PracticeAnswer[]>("practice-waiting", () => []);
  /** Why the waiting answers were not saved, or why saving did not start. */
  const trouble = useState<ReviewTrouble | null>(
    "practice-trouble",
    () => null,
  );
  const sending = useState("practice-sending", () => false);

  const check = async () => {
    if (!reviewsOn.value || saving.value) return;
    trouble.value = null;
    try {
      const { data } = await $fetch<ApiResponse<PracticeToday>>(
        ROUTES.practice,
        { redirect: "error" },
      );
      today.value = data.answers;
      saving.value = true;
    } catch (error) {
      trouble.value = troubleOf(error);
    }
  };

  /** Sends the waiting answers in order; the first that fails stays, with
   *  those after it, for the next try. */
  const send = async () => {
    if (sending.value) return;
    sending.value = true;
    trouble.value = null;
    try {
      while (waiting.value[0]) {
        await $fetch(ROUTES.practice, {
          method: "POST",
          body: waiting.value[0],
          redirect: "error",
        });
        waiting.value = waiting.value.slice(1);
        today.value += 1;
      }
    } catch (error) {
      trouble.value = troubleOf(error);
    } finally {
      sending.value = false;
    }
  };

  const add = (answer: Omit<PracticeAnswer, "id">) => {
    waiting.value = [...waiting.value, { id: crypto.randomUUID(), ...answer }];
    return send();
  };

  return { saving, today, waiting, trouble, sending, check, send, add };
}

/** The answer to the free card on screen: saved once each time it is asked. */
export function usePractice(
  deck: CardDeck,
  /** The card (a word's day, a kanji or a kana), and the side it asks from. */
  card: () => string | undefined,
  mode: () => string,
  /** Moves the deck on once the reader has said whether they knew the card. */
  next: () => void,
) {
  const { saving, check, add } = usePracticeSaving();
  onMounted(check);

  const answered = ref(false);
  watch([card, mode], () => (answered.value = false), { flush: "sync" });

  const record = (knew: boolean) => {
    const id = card();
    if (!saving.value || answered.value || !id) return;
    answered.value = true;
    void add({ deck, card: id, knew });
  };
  /** The page's `FlashDeck` (`ref="deck"`). */
  const deckBox = ref<{ focusTurn: () => void } | null>(null);
  /** Saves what the reader says of a card they only turned, and moves on. */
  const grade = (knew: boolean) => {
    record(knew);
    next();
    deckBox.value?.focusTurn();
  };
  return {
    record,
    grade,
    deck: deckBox,
    /** A card that was only turned: its reader still has to say. */
    asksKnew: computed(() => saving.value && !answered.value),
  };
}
