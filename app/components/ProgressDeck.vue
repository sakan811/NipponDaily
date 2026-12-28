<template>
  <section aria-labelledby="deck-heading" class="space-y-3">
    <h2 id="deck-heading" class="section-title below-header">
      {{ DECK_INFO[deck].label }} reviews
    </h2>
    <p
      v-if="!reviews"
      data-testid="progress-deck-off"
      class="font-body-serif text-sm text-stone-700 dark:text-stone-300"
    >
      {{ TROUBLE_TEXT.behind }}
    </p>
    <template v-else>
      <div class="charm p-5 flex flex-wrap items-center justify-between gap-3">
        <p
          data-testid="progress-deck-next"
          class="font-body-serif text-stone-700 dark:text-stone-300"
        >
          {{ next.text }}
        </p>
        <UButton v-if="next.deck" :to="todayPath(deck)" size="md"
          >Review the {{ deck }}</UButton
        >
      </div>
      <template v-if="reviews.answers">
        <div data-testid="progress-deck" class="space-y-1.5">
          <ProgressBar
            :begun="reviews.begun"
            :known="reviews.known"
            :open="reviews.open"
            height-class="h-2.5"
          />
          <p class="text-sm tabular-nums text-stone-700 dark:text-stone-300">
            <strong class="font-semibold">{{ reviews.begun }}</strong> of
            {{ reviews.open }} started ({{ reviews.known }} well known)
          </p>
          <p
            v-if="recallText(deck, reviews.recall)"
            data-testid="progress-recall"
            class="text-sm text-stone-700 dark:text-stone-300"
          >
            {{ recallText(deck, reviews.recall) }}
          </p>
        </div>
        <h3 class="text-sm font-semibold">
          Answers in the last {{ PROGRESS_DAYS }} days
        </h3>
        <ProgressChart :days="reviews.days" />
        <template v-if="reviews.hard.length">
          <h3 class="text-sm font-semibold">
            The {{ cardNoun(deck, 2) }} you miss most
          </h3>
          <ul data-testid="progress-deck-hard" class="space-y-2">
            <li
              v-for="{ text, times, days } in reviews.hard"
              :key="text"
              class="flex items-baseline justify-between gap-3 border-b border-stone-300/70 dark:border-stone-700/70 pb-2"
            >
              <NuxtLink
                v-if="deck === 'kanji'"
                :to="kanjiPath(text)"
                lang="ja"
                class="tap-target font-serif text-lg underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                >{{ text }}</NuxtLink
              >
              <span v-else lang="ja" class="font-serif text-lg">{{
                text
              }}</span>
              <span
                class="shrink-0 text-sm tabular-nums text-stone-600 dark:text-stone-400"
                >{{ forgottenText(times, days) }}</span
              >
            </li>
          </ul>
        </template>
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ProgressBar from "./ProgressBar.vue";
import ProgressChart from "./ProgressChart.vue";
import { DECK_INFO } from "../utils/learn";
import { forgottenText, nextStep, recallText } from "../utils/progress";
import { TROUBLE_TEXT } from "../utils/review-trouble";
import { kanjiPath, todayPath } from "../utils/seo";
import { PROGRESS_DAYS } from "~~/shared/limits";
import { cardNoun } from "~~/shared/review";
import type { DeckProgress } from "~~/types/index";

/** What the kanji's or the kana's own reviews add up to; null where the
 *  database has no place for them yet. */
const props = defineProps<{
  deck: "kanji" | "kana";
  reviews: DeckProgress | null;
}>();

const next = computed(() =>
  nextStep(props.reviews ? [{ deck: props.deck, ...props.reviews }] : []),
);
</script>
