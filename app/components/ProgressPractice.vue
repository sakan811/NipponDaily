<template>
  <section aria-labelledby="practice-heading" class="space-y-3">
    <h2 id="practice-heading" class="section-title below-header">
      Flashcard practice
    </h2>
    <p
      v-if="!practice"
      data-testid="progress-practice-off"
      class="font-body-serif text-sm text-stone-700 dark:text-stone-300"
    >
      {{ TROUBLE_TEXT.behind }}
    </p>
    <template v-else>
      <p class="font-body-serif text-sm text-stone-700 dark:text-stone-300">
        <template v-if="practice.cards">
          Your answers on the
          <NuxtLink
            :to="to"
            class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >{{ noun }} flashcards</NuxtLink
          >, counted apart from the reviews.
        </template>
        <template v-else>
          No answers yet. What you answer on the
          <NuxtLink
            :to="to"
            class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
            >{{ noun }} flashcards</NuxtLink
          >
          is counted here, apart from the reviews.
        </template>
      </p>
      <dl
        v-if="practice.cards"
        data-testid="progress-practice"
        class="grid grid-cols-[repeat(auto-fit,minmax(max(8rem,50%-0.5rem),1fr))] sm:grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2 sm:gap-3"
      >
        <div
          v-for="stat in practiceStats(practice)"
          :key="stat.label"
          class="charm charm--tile px-3 sm:px-4 py-3 flex flex-col"
        >
          <dt class="text-sm text-stone-600 dark:text-stone-400">
            {{ stat.label }}
          </dt>
          <dd class="text-2xl font-serif font-bold tabular-nums">
            {{ stat.value }}
          </dd>
        </div>
      </dl>
      <div v-if="practice.missed.length" class="space-y-1">
        <h3 class="text-sm font-semibold">Missed last time, newest first</h3>
        <ul
          data-testid="progress-practice-missed"
          class="flex flex-wrap gap-x-4 gap-y-1"
        >
          <li v-for="card in practice.missed" :key="card.date ?? card.text">
            <NuxtLink
              v-if="linkOf(card)"
              :to="linkOf(card)"
              lang="ja"
              class="tap-row font-serif text-lg underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
              >{{ card.text }}</NuxtLink
            >
            <span v-else lang="ja" class="font-serif text-lg">{{
              card.text
            }}</span>
          </li>
        </ul>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { practiceStats } from "../utils/progress";
import { TROUBLE_TEXT } from "../utils/review-trouble";
import { kanjiPath } from "../utils/seo";
import type { PracticeDeck } from "~~/shared/review";
import type { PracticeSummary } from "~~/types/index";

/** What the answers on one free deck add up to; null where the database has
 *  no place for them yet. */
const props = defineProps<{
  deck: PracticeDeck;
  /** What the deck's cards are, and where they are dealt. */
  noun: string;
  to: string;
  practice: PracticeSummary | null;
}>();

/** A word or a kanji has a page of its own; a kana has none. */
const linkOf = (card: PracticeSummary["missed"][number]) =>
  card.date
    ? `/words/${card.date}`
    : props.deck === "kanji"
      ? kanjiPath(card.text)
      : undefined;
</script>
