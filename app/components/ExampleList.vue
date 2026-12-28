<template>
  <ul data-testid="word-examples" class="space-y-4">
    <li
      v-for="ex in examples"
      :key="ex.id"
      data-testid="word-example"
      class="charm charm--tile px-4 py-3 space-y-1"
    >
      <p
        class="text-xl font-serif text-stone-900 dark:text-white [&_rt]:text-[0.6em] [&_rt]:text-stone-700 dark:[&_rt]:text-stone-300"
        :class="ex.furigana ? 'leading-loose' : ''"
        lang="ja"
      >
        <SentenceText :example="ex" />
      </p>
      <p
        data-testid="word-example-en"
        class="text-base text-stone-700 dark:text-stone-300 font-body-serif"
      >
        {{ ex.en }}
      </p>
      <p class="text-xs text-stone-600 dark:text-stone-400">
        <SentenceLinks :example="ex" />
      </p>
    </li>
  </ul>
  <SentenceNote />
</template>

<script setup lang="ts">
import SentenceLinks from "./SentenceLinks.vue";
import SentenceNote from "./SentenceNote.vue";
import SentenceText from "./SentenceText.vue";
import type { WordExample } from "~~/types/index";

/** The sentences that use a word, each with its Tatoeba credit, and the line
 *  that says where they come from: one copy for the word page and the cards. */
defineProps<{ examples: WordExample[] }>();
</script>
