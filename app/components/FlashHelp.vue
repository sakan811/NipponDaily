<template>
  <p
    data-testid="learn-help"
    class="text-sm text-stone-600 dark:text-stone-400 mt-4"
  >
    Nothing is saved: no score and no progress. Your place is kept only in this
    tab's memory, so leaving the page and coming back returns to it, and a
    reload starts again.
    <span v-if="keys" class="touch:hidden"
      >Arrow keys: previous and next. Enter or Space: show the answer.<template
        v-if="choices"
      >
        Number keys: pick a choice.</template
      ></span
    >
  </p>
</template>

<script setup lang="ts">
/** The line under a deck of flashcards: what is kept, and the keys. */
defineProps<{
  keys: boolean;
  /** The card offers choices to pick from. */
  choices?: boolean;
}>();
</script>
