<template>
  <div v-if="!wordUp" class="min-w-0 max-w-full">
    <dt class="kicker text-stone-600 dark:text-stone-400">Word</dt>
    <dd
      data-testid="learn-term"
      lang="ja"
      class="text-4xl font-serif text-stone-900 dark:text-white break-all"
    >
      {{ word.term }}
    </dd>
  </div>
  <div v-if="mode !== 'reading'" class="min-w-0 max-w-full">
    <dt class="kicker text-stone-600 dark:text-stone-400">Reading</dt>
    <dd
      data-testid="learn-kana"
      lang="ja"
      class="text-xl font-serif text-primary-600 dark:text-primary-400 break-all"
    >
      {{ word.kana }}
    </dd>
  </div>
  <div v-if="mode !== 'meaning'" class="min-w-0 max-w-full">
    <dt class="kicker text-stone-600 dark:text-stone-400">Meaning</dt>
    <dd
      data-testid="learn-meaning"
      :class="[
        'font-body-serif text-stone-900 dark:text-white break-words [overflow-wrap:anywhere]',
        wordUp ? 'text-2xl' : 'text-lg',
      ]"
    >
      <JaText :text="word.meaning" />
    </dd>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import JaText from "./JaText.vue";
import type { WordSide } from "../utils/learn";

/** The answer side of a word's flashcard: all but the side that faced up. */
const props = defineProps<{
  word: { term: string; kana: string; meaning: string };
  mode: WordSide;
}>();
/** Whether the word itself faced up. */
const wordUp = computed(() =>
  ["term", "kana", "alike", "tiles"].includes(props.mode),
);
</script>
