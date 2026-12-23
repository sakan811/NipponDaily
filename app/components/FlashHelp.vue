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
        @click="send"
      >
        Try again
      </button>
      <SignInAgain v-if="trouble === 'closed' || trouble === 'unreachable'" />
    </p>
    <p>
      <span v-if="saving" data-testid="practice-saving"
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
        >Arrow keys: previous and next. Enter or Space: show the
        answer.<template v-if="numberKeys">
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
import { computed } from "vue";
import SignInAgain from "./SignInAgain.vue";
import { usePracticeSaving } from "../composables/usePractice";
import { TROUBLE_TEXT } from "../utils/review-trouble";
import { PROGRESS_PATH } from "~~/shared/nav";
import { REVIEW_GRADES } from "~~/shared/review";

/** The lines under a deck of free flashcards: what is kept, and the keys. */
const props = defineProps<{
  keys: boolean;
  /** The card offers choices to pick from. */
  choices?: boolean;
}>();
const { saving, today, waiting, trouble, send } = usePracticeSaving();

const numberKeys = computed(() =>
  [
    ...(props.choices ? ["pick a choice"] : []),
    ...(saving.value
      ? [
          `after turning a card, say ${REVIEW_GRADES.map((g) => `“${g.label}”`).join(" or ")}`,
        ]
      : []),
  ].join("; "),
);
</script>
