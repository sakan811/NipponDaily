<template>
  <div
    ref="box"
    data-testid="learn-sentence"
    tabindex="-1"
    class="w-full space-y-2 text-left scroll-mb-28"
  >
    <p
      v-if="loading && !payload"
      role="status"
      class="text-sm text-stone-600 dark:text-stone-400 text-center"
    >
      Looking for a sentence…
    </p>
    <p
      v-else-if="error"
      role="status"
      class="text-sm text-stone-600 dark:text-stone-400 text-center"
    >
      The sentence could not be loaded.
      <button
        type="button"
        data-testid="learn-sentence-retry"
        class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
        @click="retry"
      >
        Try again
      </button>
    </p>
    <p
      v-else-if="!payload?.entry.examples?.length"
      data-testid="learn-sentence-none"
      class="text-sm text-stone-600 dark:text-stone-400 text-center"
    >
      No sentence for this word: the sources have none that qualifies.
    </p>
    <ExampleList v-else :examples="payload.entry.examples.slice(0, 1)" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import ExampleList from "./ExampleList.vue";
import { useDailyWord } from "../composables/useDailyWord";

/**
 * One example sentence for a card's word, read only once it is mounted: by the
 * reader's click, or beside a review card that is new or was missed. A deck of
 * cards so costs no request per word. It is the word page's own sentence, with its credit line.
 */
const props = defineProps<{
  date: string;
  /** Opened with its card, not by a button: focus stays where it is. */
  quiet?: boolean;
}>();
/** Focus moves here when the button that asked for the sentence goes, so a
 *  keyboard reader is not dropped to the top of the page. */
const box = ref<HTMLElement | null>(null);
onMounted(() => {
  if (!props.quiet) box.value?.focus();
});
const { payload, loading, error, refresh } = useDailyWord(() => props.date);
/** The button leaves while the sentence loads, so focus moves to the box. */
const retry = () => {
  box.value?.focus();
  void refresh();
};
</script>
