<template>
  <p class="text-sm text-stone-600 dark:text-stone-400">
    Could not load this kanji's {{ what }}.
    <button
      type="button"
      class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
      @click="$emit('retry')"
    >
      Try again
    </button>
  </p>
</template>

<script setup lang="ts">
/** The part of a kanji's flashcard that could not be loaded, and a way to ask
 *  for it again. */
defineProps<{ what: string }>();
defineEmits<{ retry: [] }>();
</script>
