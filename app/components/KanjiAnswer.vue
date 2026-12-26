<template>
  <div v-if="mode === 'meaning'">
    <dt class="kicker text-stone-600 dark:text-stone-400">Kanji</dt>
    <dd
      data-testid="kanji-answer-char"
      lang="ja"
      class="text-5xl font-serif text-stone-900 dark:text-white"
    >
      {{ kanji.char }}
    </dd>
  </div>
  <div v-if="mode === 'kanji'" class="max-w-sm">
    <dt class="kicker text-stone-600 dark:text-stone-400">Meanings</dt>
    <dd
      data-testid="kanji-answer-meaning"
      class="text-xl font-body-serif text-stone-900 dark:text-white"
    >
      {{ kanji.meanings.join(", ") || "None listed" }}
    </dd>
  </div>
  <div v-for="reading in readings" :key="reading.label">
    <dt class="kicker text-stone-600 dark:text-stone-400">
      {{ reading.label }}
    </dt>
    <dd lang="ja" class="text-lg font-serif text-stone-900 dark:text-white">
      {{ reading.list.join("・") }}
    </dd>
  </div>
  <div v-if="kanji.words?.length" class="max-w-sm basis-full sm:max-w-none">
    <dt class="kicker text-stone-600 dark:text-stone-400">In words</dt>
    <dd
      v-for="word in kanji.words.slice(0, REVIEW_KANJI_WORDS)"
      :key="word.date"
      data-testid="kanji-answer-word"
      class="text-sm text-stone-700 dark:text-stone-300"
    >
      <span lang="ja" class="text-lg font-serif text-stone-900 dark:text-white"
        >{{ word.term }}（{{ word.kana }}）</span
      >
      <JaText :text="word.meaning" />
    </dd>
  </div>
  <div>
    <dt class="kicker text-stone-600 dark:text-stone-400">Details</dt>
    <dd class="text-sm text-stone-700 dark:text-stone-300">
      {{ kanji.strokeCount }}
      {{ kanji.strokeCount === 1 ? "stroke" : "strokes" }} · {{ kanji.count }}
      {{ wordNoun(kanji.count) }}
      <template v-if="kanji.grade">
        · {{ kanjiGradeLabel(kanji.grade) }}
      </template>
    </dd>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import JaText from "./JaText.vue";
import { REVIEW_KANJI_WORDS } from "~~/shared/limits";
import type { KanjiMode } from "../utils/learn";
import { wordNoun } from "~~/shared/count";
import { KANJI_TERMS, kanjiGradeLabel } from "~~/shared/word-labels";
import type { ReviewKanji } from "~~/types/index";

/** The answer side of a kanji's flashcard: all but the side that faced up. A
 *  few words stand for the many: the kanji's page lists them all. */
const props = defineProps<{ kanji: ReviewKanji; mode: KanjiMode }>();

const readings = computed(() =>
  [
    { label: KANJI_TERMS.onyomi.label, list: props.kanji.on },
    { label: KANJI_TERMS.kunyomi.label, list: props.kanji.kun },
  ].filter((r) => r.list.length),
);
</script>
