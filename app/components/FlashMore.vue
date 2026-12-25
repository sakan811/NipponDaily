<template>
  <div class="flex flex-wrap items-center justify-center gap-x-4">
    <span
      data-testid="learn-word-level"
      class="season-chip border border-stone-300 dark:border-stone-700 px-2 py-0.5 text-xs text-stone-700 dark:text-stone-300"
      >JLPT {{ word.level }}</span
    >
    <NuxtLink
      :to="`/words/${word.date}`"
      data-testid="learn-word-link"
      class="hint tap-row text-sm underline hover:text-primary-600 dark:hover:text-primary-400"
      >Open the word's page</NuxtLink
    >
  </div>
  <UButton
    v-if="!asked"
    data-testid="learn-sentence-show"
    class="tap-target"
    color="neutral"
    variant="outline"
    size="sm"
    @click="asked = true"
  >
    Show a sentence
  </UButton>
  <LearnSentence v-else :date="word.date" :quiet="sentence" />
</template>

<script setup lang="ts">
import { ref } from "vue";
import LearnSentence from "./LearnSentence.vue";
import type { JlptLevel } from "~~/types/index";

/** What a turned word card offers below its answer. Mount it by word (`:key`):
 *  hiding the answer or turning to another card then forgets that a sentence
 *  was asked for, so it never comes back unasked. */
const props = defineProps<{
  word: { date: string; level: JlptLevel };
  /** Opens with the sentence, for a word that needs one: new, or missed. */
  sentence?: boolean;
}>();
const asked = ref(props.sentence);
</script>
