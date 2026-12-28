<template>
  <div v-if="mode !== 'kanji'" class="basis-full">
    <dt class="sr-only">Kanji</dt>
    <dd
      data-testid="kanji-answer-char"
      lang="ja"
      class="text-5xl font-serif text-stone-900 dark:text-white"
    >
      {{ kanji.char }}
    </dd>
  </div>
  <div v-if="mode === 'kanji' || mode === 'shape'" class="basis-full">
    <dt class="sr-only">Meanings</dt>
    <dd
      data-testid="kanji-answer-meaning"
      class="text-lg leading-snug font-body-serif text-stone-900 dark:text-white"
    >
      {{ kanji.meanings.join(", ") || "None listed" }}
    </dd>
  </div>
  <div
    v-for="reading in readings"
    :key="reading.label"
    class="flex flex-wrap items-center justify-center gap-x-2"
  >
    <dt class="kicker text-stone-600 dark:text-stone-400">
      {{ reading.label }}
    </dt>
    <dd class="font-serif text-stone-900 dark:text-white">
      <span lang="ja">{{ reading.shown.join("・") }}</span>
      <span
        v-if="reading.more"
        data-testid="kanji-answer-more"
        class="ml-1.5 text-sm font-sans text-stone-600 dark:text-stone-400"
        >+{{ reading.more }} more</span
      >
    </dd>
  </div>
  <div v-if="kanji.words?.length" class="basis-full">
    <dt class="sr-only">In words</dt>
    <dd
      v-for="word in kanji.words.slice(0, REVIEW_KANJI_WORDS)"
      :key="word.date"
      data-testid="kanji-answer-word"
      class="text-sm text-stone-700 dark:text-stone-300"
    >
      <span
        lang="ja"
        class="text-base font-serif text-stone-900 dark:text-white"
        >{{ word.term }}（{{ word.kana }}）</span
      >
      <JaText :text="word.meaning" />
    </dd>
  </div>
  <div class="basis-full text-sm text-stone-700 dark:text-stone-300">
    <dt class="sr-only">Details</dt>
    <dd class="flex flex-wrap items-center justify-center gap-x-3">
      <span>
        {{ kanji.strokeCount }}
        {{ kanji.strokeCount === 1 ? "stroke" : "strokes"
        }}<template v-if="kanji.grade">
          · {{ kanjiDeckName(kanji.grade) }}</template
        >
      </span>
      <NuxtLink
        :to="kanjiPath(kanji.char)"
        data-testid="kanji-open-page"
        class="tap-row underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
        >Open the kanji page</NuxtLink
      >
    </dd>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import JaText from "./JaText.vue";
import { CARD_READINGS, REVIEW_KANJI_WORDS } from "~~/shared/limits";
import { kanjiDeckName, type KanjiMode } from "../utils/learn";
import { kanjiPath } from "../utils/seo";
import { KANJI_TERMS } from "~~/shared/word-labels";
import type { ReviewKanji } from "~~/types/index";

/** The answer side of a kanji's flashcard: all but the side that faced up. A
 *  few readings and words stand for the many, so the card stays short: the
 *  kanji's page lists them all. */
const props = defineProps<{ kanji: ReviewKanji; mode: KanjiMode }>();

const readings = computed(() =>
  [
    { label: KANJI_TERMS.onyomi.label, list: props.kanji.on },
    { label: KANJI_TERMS.kunyomi.label, list: props.kanji.kun },
  ]
    .filter((r) => r.list.length)
    .map(({ label, list }) => ({
      label,
      shown: list.slice(0, CARD_READINGS),
      more: Math.max(0, list.length - CARD_READINGS),
    })),
);
</script>
