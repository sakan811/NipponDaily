<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-5xl py-8 sm:py-12 flex-1"
    >
      <GroupedIndex
        kicker="The Parts"
        title="Words are built from the same pieces"
        error-title="Unable to Load the Parts"
        :items="index?.parts ?? null"
        :item-key="(part) => part.text"
        :loading="loading"
        :error="error"
        noun="parts"
        placeholder="Find a part, or a reading"
        :match="matchPart"
        columns="grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
        recurring-title="Seen in more than one word"
        recurring-empty="No part has turned up in more than one word yet."
        recurring-testid="parts-recurring"
        once-title="Seen once so far"
        once-testid="parts-once"
        @retry="refresh()"
      >
        <template #lede>
          Every part that a word's “Taken apart” row has shown so far, gathered
          in one place. Open one to see each word it turns up in — and the
          different readings it takes from word to word.
        </template>

        <template #recurring="{ item: part }">
          <NuxtLink
            :to="partPath(part.text)"
            data-testid="part-link"
            no-prefetch
            class="charm charm--tile index-tile"
          >
            <span class="flex items-baseline justify-between gap-2">
              <span lang="ja" class="index-glyph text-3xl">{{
                part.text
              }}</span>
              <span class="hint">{{ part.count }} words</span>
            </span>
            <span
              lang="ja"
              class="mt-1 block text-sm text-primary-600 dark:text-primary-400"
              >{{ part.readings.join(" · ") }}</span
            >
          </NuxtLink>
        </template>

        <template #once="{ item: part }">
          <NuxtLink
            :to="partPath(part.text)"
            lang="ja"
            no-prefetch
            class="season-chip season-card index-chip text-lg"
            >{{ part.text }}</NuxtLink
          >
        </template>

        <template #note>
          <p class="mt-12 text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
            Some words are not here. A word is split only when it has a quoted
            Wiktionary origin. The parts named there are used if they add up to
            its spelling and reading. If they do not, the word may be split into
            its kanji instead.
          </p>
        </template>
      </GroupedIndex>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { SECTION_PATHS } from "~~/shared/nav";
import AppShell from "../../components/AppShell.vue";
import GroupedIndex from "../../components/GroupedIndex.vue";
import { usePageSeo } from "../../composables/usePageSeo";
import { usePartsIndex } from "../../composables/useParts";
import { partPath } from "../../utils/seo";
import { foldForSearch, soundOf, type Search } from "~~/shared/search-text";
import type { PartSummary } from "~~/types/index";

const { index, loading, error, refresh } = usePartsIndex();

/** A part answers a search that is in its text, or in one of its readings
 *  (typed in kana, or in romaji, which is read as kana). */
const matchPart = (p: PartSummary, { text, reading }: Search): boolean =>
  [p.text, ...p.readings].some((of) =>
    reading ? soundOf(of).includes(reading) : foldForSearch(of).includes(text),
  );

usePageSeo({
  title: "The parts words are built from",
  description:
    "Every part NipponDaily's words have been taken apart into — and each word it turns up in, with the reading it takes there.",
  path: SECTION_PATHS.parts,
});
</script>
