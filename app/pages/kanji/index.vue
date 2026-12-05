<template>
  <AppShell>
    <div class="relative z-10 container mx-auto px-4 max-w-5xl py-16 flex-1">
      <GroupedIndex
        kicker="The Kanji"
        title="The characters the words are written with"
        error-title="Unable to Load the Kanji"
        :items="index?.kanji ?? null"
        :item-key="(k) => k.char"
        :loading="loading"
        :error="error"
        columns="grid-cols-3 sm:grid-cols-4 md:grid-cols-6"
        recurring-title="In more than one word"
        recurring-empty="No kanji has turned up twice yet. Check back as more words open."
        recurring-testid="kanji-recurring"
        once-title="In one word so far"
        once-testid="kanji-once"
        @retry="refresh()"
      >
        <template #lede>
          Every kanji an open word is spelled with, with what KANJIDIC2 says
          about it: its readings, its meanings, its school grade. Open one to
          see each word so far that uses it.
        </template>

        <template #recurring="{ item: k }">
          <NuxtLink
            :to="kanjiPath(k.char)"
            data-testid="kanji-link"
            class="season-box season-card block px-3 py-3 text-center"
          >
            <span
              class="block text-4xl font-serif font-bold text-stone-900 dark:text-white"
              >{{ k.char }}</span
            >
            <span class="block text-xs text-stone-600 dark:text-stone-400"
              >{{ k.count }} words</span
            >
          </NuxtLink>
        </template>

        <template #once="{ item: k }">
          <NuxtLink
            :to="kanjiPath(k.char)"
            data-testid="kanji-link"
            class="season-chip season-card inline-flex items-center justify-center px-3 py-1 font-serif text-xl tap-target"
            >{{ k.char }}</NuxtLink
          >
        </template>

        <template #note>
          <p class="mt-12 text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
            Readings, meanings, grades and frequency ranks are KANJIDIC2's own
            (<RichText :text="SOURCES.edrdg.credit" />). They describe the
            character, not each word it appears in.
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
import RichText from "../../components/RichText.vue";
import { usePageSeo } from "../../composables/usePageSeo";
import { useKanjiIndex } from "../../composables/useKanji";
import { kanjiPath } from "../../utils/seo";
import { SOURCES } from "~~/shared/sources";

const { index, loading, error, refresh } = useKanjiIndex();

usePageSeo({
  title: "The kanji the words are written with",
  description:
    "Every kanji NipponDaily's words are spelled with, with KANJIDIC2's readings, meanings and school grade, and each word it turns up in.",
  path: SECTION_PATHS.kanji,
});
</script>
