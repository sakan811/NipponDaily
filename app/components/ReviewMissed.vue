<template>
  <div data-testid="review-missed">
    <p class="kicker text-stone-600 dark:text-stone-400">Look at these again</p>
    <ul class="mt-1">
      <li
        v-for="card in cards"
        :key="card.text"
        class="flex flex-wrap items-baseline gap-x-2"
      >
        <NuxtLink
          v-if="card.to"
          :to="card.to"
          lang="ja"
          class="tap-row text-lg font-serif text-stone-900 dark:text-white underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
          >{{ card.text }}</NuxtLink
        >
        <span
          v-else
          lang="ja"
          class="text-lg font-serif text-stone-900 dark:text-white"
          >{{ card.text }}</span
        >
        <span class="min-w-0 text-sm break-words"
          ><JaText :text="card.says"
        /></span>
        <span
          v-if="card.mixUp"
          data-testid="review-mix-up"
          class="w-full text-sm break-words text-stone-600 dark:text-stone-400"
          ><JaText :text="card.mixUp"
        /></span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import JaText from "./JaText.vue";
import { kanaCards } from "../data/kana-guide";
import { cardOf, isKanji, isWord } from "../utils/review-item";
import type { MixUp } from "../utils/quiz";
import { kanjiPath } from "../utils/seo";
import type { ReviewItem } from "~~/types/index";

/** The cards a set of reviews missed, each with what it means or how it
 *  sounds, and a link to its page where it has one. */
const props = defineProps<{
  missed: readonly ReviewItem[];
  /** The wrong choice each card was taken for, by card. */
  mixUps?: Readonly<Record<string, MixUp>>;
}>();

const mixUpOf = (card: ReviewItem) => {
  const wrong = props.mixUps?.[cardOf(card)]?.wrong;
  return wrong && `You picked “${wrong.text}”${wrong.of && ` (${wrong.of})`}.`;
};

const cards = computed(() =>
  props.missed.map((card) => {
    if (isWord(card))
      return {
        text: card.term,
        says: `${card.kana} · ${card.meaning}`,
        to: `/words/${card.date}`,
        mixUp: mixUpOf(card),
      };
    if (isKanji(card))
      return {
        text: card.char,
        says: card.meanings.join(", "),
        to: kanjiPath(card.char),
        mixUp: mixUpOf(card),
      };
    const romaji = kanaCards().find((c) => c.kana === card.kana)?.romaji;
    return { text: card.kana, says: romaji ?? "", mixUp: mixUpOf(card) };
  }),
);
</script>
