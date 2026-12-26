<template>
  <section
    data-testid="learn-deck"
    aria-label="Flashcards"
    class="mt-2 sm:mt-4 sideways:mt-2 space-y-2 sm:space-y-3"
    @keydown.left.exact="onArrow($event, -1)"
    @keydown.right.exact="onArrow($event, 1)"
    @keydown="onAnsweredKey"
  >
    <div class="space-y-1.5">
      <div class="flex items-baseline justify-between gap-2">
        <p
          tabindex="-1"
          class="text-sm text-stone-600 dark:text-stone-400"
          data-testid="learn-caption"
        >
          <span data-testid="learn-position"
            >Card {{ position + 1 }} of {{ total }}</span
          ><span v-if="shuffled" data-testid="learn-shuffled">, shuffled</span>
        </p>
        <span
          v-if="total > 1"
          aria-hidden="true"
          class="text-xs tabular-nums text-stone-600 dark:text-stone-400"
          >{{ Math.round(((position + 1) / total) * 100) }}%</span
        >
      </div>
      <div
        v-if="total > 1"
        aria-hidden="true"
        class="charm-bar h-1.5 w-full bg-stone-200/70 dark:bg-stone-800"
      >
        <span
          class="block h-full bg-primary-500 transition-[width] duration-200"
          :style="{ width: `${((position + 1) / total) * 100}%` }"
        />
      </div>
    </div>
    <p role="status" class="sr-only" data-testid="learn-status">
      Card {{ position + 1 }} of {{ total }}. {{ promptLabel }}
      <span :lang="promptLang">{{ promptText }}</span>
      <template v-if="total > 1 && position === total - 1">Last card.</template>
    </p>

    <div
      ref="card"
      data-testid="learn-card"
      class="charm charm--featured scroll-mt-[calc(var(--header-height)+1.05rem)] mt-5! px-5 py-4 sm:px-10 sm:py-5 sideways:py-3 min-h-44 flex flex-col items-center justify-center gap-3 sideways:gap-2 text-center"
    >
      <CharmCord />
      <p class="kicker text-stone-600 dark:text-stone-400">
        {{ promptLabel }}
      </p>
      <slot name="prompt" />
      <slot name="ask" />

      <!-- One button that stays mounted and in place, so focus stays on it. -->
      <UButton
        v-if="!shown"
        ref="revealButton"
        data-testid="learn-reveal"
        class="tap-target"
        :variant="revealed || $slots.ask ? 'outline' : 'solid'"
        :color="revealed || $slots.ask ? 'neutral' : 'primary'"
        size="md"
        aria-controls="learn-answer"
        :aria-expanded="revealed"
        @click="revealed = !revealed"
      >
        {{ revealed ? "Hide the answer" : "Show the answer" }}
      </UButton>

      <div id="learn-answer" ref="answerBox" aria-live="polite" class="w-full">
        <dl
          v-if="revealed"
          data-testid="learn-answer"
          class="card-reveal w-full border-t border-dashed border-(--charm-stitch) pt-3 flex flex-row flex-wrap items-start justify-center gap-x-8 gap-y-2 sm:gap-x-10 text-center"
        >
          <slot name="answer" />
        </dl>
      </div>

      <slot v-if="revealed" name="more" />
    </div>

    <!-- The answer can push these below the fold, so they stick
             to the bottom of the screen, clear of the home bar. A
             page's own steps wrap when the reader's text is large. -->
    <div
      v-if="!$slots.steps || revealed"
      ref="stepsBar"
      data-testid="learn-steps"
      :class="[
        $slots.steps
          ? 'grid-cols-[repeat(auto-fit,minmax(3.75rem,1fr))] gap-2'
          : 'grid-cols-2 gap-3',
        revealed
          ? 'sticky bottom-0 z-20'
          : 'sm:upright:sticky sm:bottom-0 sm:z-20',
      ]"
      class="grid bg-(--canvas) sm:py-2 max-sm:border-t max-sm:border-dashed max-sm:border-(--charm-stitch) max-sm:pt-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div v-if="revealed && $slots.grade" class="col-span-full">
        <slot name="grade" />
      </div>
      <slot name="steps">
        <UButton
          data-testid="learn-prev"
          class="tap-target justify-center"
          color="neutral"
          variant="outline"
          icon="i-heroicons-arrow-left"
          @click="move(() => $emit('step', -1))"
        >
          Previous
        </UButton>
        <UButton
          data-testid="learn-next"
          class="tap-target justify-center"
          color="primary"
          variant="solid"
          icon="i-heroicons-arrow-right"
          trailing
          @click="move(() => $emit('step', 1))"
        >
          Next
        </UButton>
      </slot>
    </div>
    <div
      v-if="!$slots.steps"
      class="flex flex-wrap items-center justify-center gap-2"
    >
      <UButton
        data-testid="learn-shuffle"
        class="tap-target"
        color="neutral"
        variant="outline"
        size="sm"
        icon="i-heroicons-arrows-right-left"
        @click="move(() => $emit('shuffle'))"
      >
        Shuffle
      </UButton>
      <UButton
        v-if="shuffled"
        data-testid="learn-in-order"
        class="tap-target"
        color="neutral"
        variant="outline"
        size="sm"
        @click="move(() => $emit('in-order'))"
      >
        In order
      </UButton>
    </div>

    <p
      v-if="total > 1 && position === total - 1"
      data-testid="learn-end"
      class="text-center text-sm text-stone-600 dark:text-stone-400"
    >
      <slot name="end"
        >This is the last card. “Next” starts the deck again, or shuffle it for
        a new order.</slot
      >
    </p>

    <slot />
  </section>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, useSlots, watch } from "vue";
import CharmCord from "./CharmCord.vue";
import {
  isPlainPress,
  isTyping,
  nothingFocused,
  onQuestion,
} from "../utils/keys";

/**
 * A deck of flashcards on screen: the caption, the card with its turn button,
 * and the buttons that move through the deck. The page supplies the card's two
 * sides through slots, and the deck's state from `useFlashDeck`; the `ask`
 * slot holds a question to answer before the card is turned (`FlashQuiz`). A page whose
 * deck is not walked freely (the reviews) fills the `steps` slot with its own
 * buttons: they show once the card is turned, and there is no shuffling. The
 * `grade` slot asks, in the same bar, whether a turned card was known.
 */
const props = defineProps<{
  position: number;
  total: number;
  shuffled?: boolean;
  /** The card is shown with its answer, not asked: nothing turns it. */
  shown?: boolean;
  /** The question the front asks, and what it shows, for a screen reader. */
  promptLabel: string;
  promptText: string;
  promptLang?: string;
}>();

const emit = defineEmits<{
  (e: "step", by: 1 | -1): void;
  (e: "shuffle" | "in-order"): void;
}>();

const revealed = defineModel<boolean>("revealed", { required: true });

/** Focus goes to the turn button after a move, so Enter or Space turns the
 *  card and the arrow keys still reach the deck; or to the box a card is
 *  answered in, so typing goes on. */
const card = ref<HTMLElement | null>(null);
/** Where a card rests on the screen once it is scrolled (px): its own scroll
 *  margin, which clears the sticky header at any text size. */
const cardTop = () =>
  card.value
    ? parseFloat(getComputedStyle(card.value).scrollMarginTop) || 0
    : 0;
const scrollBy = (top: number, behavior: ScrollBehavior = "auto") =>
  window.scrollBy?.({ top, behavior });
const revealButton = ref<{ $el?: HTMLElement } | null>(null);
const move = (act: () => void) => {
  act();
  void nextTick(() => {
    (
      card.value?.querySelector<HTMLElement>("[data-deck-focus]") ??
      revealButton.value?.$el
    )?.focus({ preventScroll: true });
    // A long answer read to its end leaves the next card above the screen.
    if (card.value && card.value.getBoundingClientRect().top < cardTop())
      scrollBy(card.value.getBoundingClientRect().top - cardTop());
  });
};
/** For a page with its own buttons, which leave the screen when pressed. */
defineExpose({ focusTurn: () => move(() => {}) });

/** An arrow turns the card, except in a text box in the deck (the set box, or
 *  an answer still being typed), where it moves the caret. */
const onArrow = (event: KeyboardEvent, by: -1 | 1) => {
  if (isTyping(event)) return;
  event.preventDefault();
  move(() => emit("step", by));
};

/** Once a question is answered focus still rests on it, so Enter or Space goes
 *  to the next card. A page with its own steps moves on itself. */
const slots = useSlots();
const onAnsweredKey = (event: KeyboardEvent) => {
  if (
    slots.steps ||
    !revealed.value ||
    (event.key !== "Enter" && event.key !== " ") ||
    !isPlainPress(event) ||
    !onQuestion(event)
  )
    return;
  event.preventDefault();
  move(() => emit("step", 1));
};

/** An answer that opens below the fold, or under the bar of buttons, brings the
 *  card to the top of the screen, always to the same place, so the deck does
 *  not wander from card to card. Only a taller answer moves it further, never
 *  past its own first line. */
const answerBox = ref<HTMLElement | null>(null);
const stepsBar = ref<HTMLElement | null>(null);
watch(revealed, async (shown) => {
  if (!shown) return;
  await nextTick();
  const box = answerBox.value?.getBoundingClientRect();
  const face = card.value?.getBoundingClientRect();
  if (!box || !face) return;
  /** How far `bottom` lies under the bar of buttons, or below the screen. */
  const under = (bottom: number) =>
    bottom + 8 + (stepsBar.value?.offsetHeight ?? 0) - window.innerHeight;
  if (under(face.bottom) <= 0) return;
  const toTop = face.top - cardTop();
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  scrollBy(
    Math.max(toTop, Math.min(under(box.bottom), box.top - cardTop())),
    still ? "auto" : "smooth",
  );
});

/** The same keys before anything on the page has focus, so the deck can be
 *  used as soon as it is seen. A focused link, button or field keeps its own
 *  keys: only a press that reaches the bare page is read. */
const onPageKey = (event: KeyboardEvent) => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.isComposing ||
    !nothingFocused()
  )
    return;
  if (event.key === "ArrowLeft") move(() => emit("step", -1));
  else if (event.key === "ArrowRight") move(() => emit("step", 1));
  else if (
    (event.key === "Enter" || event.key === " ") &&
    !event.repeat &&
    !props.shown
  )
    move(() => (revealed.value = !revealed.value));
  else return;
  event.preventDefault();
};
onMounted(() => document.addEventListener("keydown", onPageKey));
onUnmounted(() => document.removeEventListener("keydown", onPageKey));
</script>
