<template>
  <div>
    <dt class="kicker text-stone-600 dark:text-stone-400">
      {{ mode === "kana" ? "Sound" : "Kana" }}
    </dt>
    <dd
      data-testid="kana-answer"
      :lang="mode === 'kana' ? undefined : 'ja'"
      class="text-4xl font-serif text-stone-900 dark:text-white"
    >
      {{ mode === "kana" ? card.romaji : card.kana }}
    </dd>
  </div>
  <div v-if="twin">
    <dt class="kicker text-stone-600 dark:text-stone-400">
      In {{ twin.script }}
    </dt>
    <dd
      data-testid="kana-answer-twin"
      lang="ja"
      class="text-4xl font-serif text-stone-900 dark:text-white"
    >
      {{ twin.kana }}
    </dd>
  </div>
  <div class="max-w-sm">
    <dt class="kicker text-stone-600 dark:text-stone-400">To remember it</dt>
    <dd class="font-body-serif text-stone-900 dark:text-white">
      <JaText :text="card.mnemonic" />
    </dd>
  </div>
</template>

<script setup lang="ts">
import JaText from "./JaText.vue";
import type { KanaCard } from "../data/kana-guide";
import type { KanaMode } from "../utils/learn";

/** The answer side of a kana's flashcard. */
defineProps<{
  card: KanaCard;
  mode: KanaMode;
  /** The same sound in the other script, when the card asked for it. */
  twin?: KanaCard;
}>();
</script>
