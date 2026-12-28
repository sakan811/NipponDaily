<template>
  <div
    data-testid="learn-help"
    class="text-sm text-stone-600 dark:text-stone-400 mt-4 space-y-2"
  >
    <p
      v-if="waiting.length && trouble"
      role="alert"
      data-testid="practice-not-saved"
      class="flex flex-wrap items-center gap-x-4 text-error-600 dark:text-error-400"
    >
      {{ waiting.length }}
      {{ waiting.length === 1 ? "answer is" : "answers are" }} not saved yet.
      {{ TROUBLE_TEXT[trouble === "closed" ? "unreachable" : trouble] }}
      <button
        type="button"
        data-testid="practice-retry"
        class="tap-row underline underline-offset-2 cursor-pointer"
        @click="retry"
      >
        Try again
      </button>
      <SignInAgain v-if="trouble === 'closed' || trouble === 'unreachable'" />
    </p>
    <p>
      <span v-if="saves" data-testid="practice-saving"
        >Your answers are saved to
        <NuxtLink
          :to="PROGRESS_PATH"
          class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >your progress</NuxtLink
        >, {{ today }} so far today. They do not change the review schedule.
      </span>
      <template v-else>Nothing is saved: no score and no progress. </template>
      Your place is kept only in this tab's memory, so leaving the page and
      coming back returns to it, and a reload starts again.
      <span v-if="keys" class="touch:hidden"
        >Arrow keys: previous and next. Enter or Space: show the answer, or the
        next card once you have answered.<template v-if="numberKeys">
          Number keys: {{ numberKeys }}.</template
        ></span
      >
    </p>
    <p
      v-if="!saving && (trouble === 'refused' || trouble === 'behind')"
      data-testid="practice-off"
    >
      {{ TROUBLE_TEXT[trouble] }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick } from "vue";
import SignInAgain from "./SignInAgain.vue";
import { usePracticeSaving } from "../composables/usePractice";
import { nothingFocused } from "../utils/keys";
import { TROUBLE_TEXT } from "../utils/review-trouble";
import { PROGRESS_PATH } from "~~/shared/nav";
import { REVIEW_GRADES } from "~~/shared/review";

/** The lines under a deck of free flashcards: what is kept, and the keys. */
const props = defineProps<{
  keys: boolean;
  /** The card offers choices to pick from. */
  choices?: boolean;
  /** The answers to these cards are never saved. */
  unsaved?: boolean;
}>();
const { saving, today, waiting, trouble, send } = usePracticeSaving();
const saves = computed(() => saving.value && !props.unsaved);

/** The button leaves while the answers are sent, so focus is put on it again,
 *  or on the deck once they are saved. */
const retry = async () => {
  await send();
  await nextTick();
  if (!nothingFocused()) return;
  const spot = waiting.value.length ? "practice-retry" : "learn-caption";
  document
    .querySelector<HTMLElement>(`[data-testid=${spot}]`)
    ?.focus({ preventScroll: true });
};

const numberKeys = computed(() =>
  [
    ...(props.choices ? ["pick a choice"] : []),
    ...(saves.value
      ? [
          `after turning a card, say ${REVIEW_GRADES.map((g) => `“${g.label}”`).join(" or ")}`,
        ]
      : []),
  ].join("; "),
);
</script>
