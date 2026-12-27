import { computed, onMounted, ref, watch } from "vue";
import { useState } from "#app";
import { useNewDay } from "./useNewDay";
import { useReviewsOn } from "./useReviews";
import { troubleOf, type ReviewTrouble } from "../utils/review-trouble";
import { jstDate } from "~~/shared/jst";
import type { CardDeck } from "~~/shared/review";
import { ROUTES } from "~~/shared/routes";
import type { ApiResponse, PracticeSaved, PracticeToday } from "~~/types/index";

interface PracticeAnswer {
  /** Repeated by a retry, so an answer is counted once. */
  id: string;
  deck: CardDeck;
  card: string;
  knew: boolean;
  /** When it was given, by this device's clock. */
  at: number;
}

/**
 * Whether the free cards save their answers, and the answers still to be sent.
 * They save only when signed in: the server is asked first, with
 * nothing in the question, so no one else's answer ever leaves the browser.
 * Kept in memory across the decks, and asked in the browser only.
 */
export function usePracticeSaving() {
  const reviewsOn = useReviewsOn();
  const saving = useState("practice-saving", () => false);
  /** Answers given today, once the server has said so. */
  const today = useState("practice-today", () => 0);
  /** The day in Japan they were given on, as the server dated it. */
  const day = useState("practice-day", () => "");
  const waiting = useState<PracticeAnswer[]>("practice-waiting", () => []);
  /** Why the waiting answers were not saved, or why saving did not start. */
  const trouble = useState<ReviewTrouble | null>(
    "practice-trouble",
    () => null,
  );
  const sending = useState("practice-sending", () => false);

  /** Asks whether answers are saved, then again only once the day has turned,
   *  which leaves the trouble of an answer still waiting as it is. */
  const check = async () => {
    if (!reviewsOn.value || (saving.value && day.value >= jstDate())) return;
    if (!saving.value) trouble.value = null;
    try {
      const { data } = await $fetch<ApiResponse<PracticeToday>>(
        ROUTES.practice,
        { redirect: "error" },
      );
      today.value = data.answers;
      day.value = data.date;
      saving.value = true;
    } catch (error) {
      if (!saving.value) trouble.value = troubleOf(error);
    }
  };

  /** Sends the waiting answers in order; the first that fails stays, with
   *  those after it, for the next try. One the server refuses for good (its
   *  card was taken out) is dropped, so it does not hold up the others. */
  const send = async () => {
    if (sending.value) return;
    sending.value = true;
    trouble.value = null;
    try {
      while (waiting.value[0]) {
        const { at, ...answer } = waiting.value[0];
        const date = await $fetch<ApiResponse<PracticeSaved>>(ROUTES.practice, {
          method: "POST",
          body: { ...answer, waited: Math.max(0, Date.now() - at) },
          redirect: "error",
        }).then(
          ({ data }) => data.date,
          (error) => {
            if (error?.statusCode !== 400) throw error;
          },
        );
        waiting.value = waiting.value.slice(1);
        // One that waited past midnight counts for the day before.
        if (date === day.value) today.value += 1;
      }
    } catch (error) {
      trouble.value = troubleOf(error);
    } finally {
      sending.value = false;
    }
  };

  const add = (answer: Omit<PracticeAnswer, "id" | "at">) => {
    waiting.value = [
      ...waiting.value,
      { id: crypto.randomUUID(), at: Date.now(), ...answer },
    ];
    return send();
  };

  return { saving, today, day, waiting, trouble, sending, check, send, add };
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
  const { saving, day, check, add } = usePracticeSaving();
  onMounted(check);
  useNewDay(
    () => void check(),
    () => (saving.value ? day.value : jstDate()),
  );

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
