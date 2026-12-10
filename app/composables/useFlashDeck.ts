import { computed, ref, watch } from "vue";
import { useState } from "#app";

/** Where a deck was left: the side face up, a shuffled order (indexes into the
 *  deck's cards; null keeps their own order) and the card. */
interface DeckState<M extends string> {
  mode: M;
  shuffled: number[] | null;
  position: number;
}

/**
 * A deck of flashcards: its order, the card it is at and the side face up.
 * Derived from the kept state rather than copied in a watcher, so the server,
 * where watchers do not run, renders the same deck the browser hydrates.
 *
 * The state is kept in memory across client navigation (another page, then
 * Back), by deck: never in the address, which would split the response cache,
 * and never in storage. A load or reload starts empty, so the server and the
 * first browser render both show the first card face down.
 */
export function useFlashDeck<M extends string>(options: {
  /** The `useState` key this page's decks are kept under. */
  state: string;
  /** Which deck is shown: whatever decides its cards, besides the mode. */
  key: () => string;
  /** The side face up to begin with. */
  first: M;
  /** How many cards the deck has in the mode it is in. */
  size: () => number;
  /** Whether two modes deal the same cards; if not, the order and place start
   *  over on a change between them. */
  sameCards?: (a: M, b: M) => boolean;
}) {
  const decks = useState<Record<string, DeckState<M>>>(
    options.state,
    () => ({}),
  );
  const key = computed(options.key);
  /** The side last faced up, which a deck not seen yet starts with. */
  const lastMode = ref<string>(decks.value[key.value]?.mode ?? options.first);
  const current = computed<DeckState<M>>(
    () =>
      decks.value[key.value] ?? {
        mode: lastMode.value as M,
        shuffled: null,
        position: 0,
      },
  );
  const save = (patch: Partial<DeckState<M>>) => {
    decks.value = {
      ...decks.value,
      [key.value]: { ...current.value, ...patch },
    };
  };

  const mode = computed(() => current.value.mode);
  watch(mode, (m) => (lastMode.value = m), { flush: "sync" });
  const shuffled = computed(() => current.value.shuffled);
  const revealed = ref(false);
  // Another deck shows its card face down.
  watch(key, () => (revealed.value = false));

  /** The cards in play, as indexes into the deck's own order. */
  const order = computed(() => {
    const n = options.size();
    return (
      shuffled.value?.filter((i) => i < n) ??
      Array.from({ length: n }, (_, i) => i)
    );
  });
  const position = computed(() =>
    Math.min(current.value.position, Math.max(0, order.value.length - 1)),
  );
  /** The index of the card showing; -1 when the deck is empty. */
  const index = computed(() => order.value[position.value] ?? -1);

  /** Start the deck over in an order (null: its own), at its first card, face
   *  down. */
  const restart = (next: number[] | null) => {
    save({ shuffled: next, position: 0 });
    revealed.value = false;
  };

  const setMode = (next: M) => {
    if (options.sameCards && !options.sameCards(mode.value, next))
      save({ mode: next, shuffled: null, position: 0 });
    else save({ mode: next });
    revealed.value = false;
  };

  /** The next (1) or previous (-1) card, round the end of the deck. */
  const step = (by: 1 | -1) => {
    const n = order.value.length;
    if (!n) return;
    save({ position: (position.value + by + n) % n });
    revealed.value = false;
  };

  /** A new order (Fisher–Yates), from the first card, face down. */
  const shuffle = () => {
    const next = [...order.value];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j]!, next[i]!];
    }
    restart(next);
  };

  /** Back to the deck's own order, from the first card, face down. */
  const inOrder = () => restart(null);

  return {
    mode,
    shuffled,
    revealed,
    order,
    position,
    index,
    setMode,
    step,
    shuffle,
    inOrder,
  };
}
