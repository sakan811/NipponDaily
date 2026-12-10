<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-5xl py-8 sm:py-12 flex-1"
    >
      <GroupedIndex
        kicker="The Kanji"
        title="The characters the words are written with"
        error-title="Unable to Load the Kanji"
        :items="index?.kanji ?? null"
        :item-key="(k) => k.char"
        :loading="loading"
        :error="error"
        noun="kanji"
        placeholder="Find a kanji, or a school grade"
        :match="matchKanji"
        :group-by="byGrade ? gradeGroupsOf : undefined"
        group-testid="kanji-grade"
        columns="grid-cols-3 sm:grid-cols-4 md:grid-cols-6"
        recurring-title="In more than one word"
        recurring-empty="No kanji has turned up in more than one word yet."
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

        <template #controls>
          <nav
            aria-label="Group the kanji"
            data-testid="kanji-grouping"
            class="mt-6 flex flex-wrap items-center gap-2 text-sm"
          >
            <span class="kicker mr-1 text-stone-600 dark:text-stone-400"
              >Group by</span
            >
            <NuxtLink
              v-for="option in GROUPINGS"
              :key="option.id"
              :to="{ query: { ...option.query, q: route.query.q } }"
              :aria-current="byGrade === option.grade ? 'page' : undefined"
              :class="[CHIP, byGrade === option.grade ? CHIP_ON : CHIP_OFF]"
              >{{ option.label }}</NuxtLink
            >
          </nav>
        </template>

        <template #recurring="{ item: k }">
          <NuxtLink
            :to="kanjiPath(k.char)"
            data-testid="kanji-link"
            no-prefetch
            class="season-box season-card index-tile text-center"
          >
            <span lang="ja" class="index-glyph text-4xl">{{ k.char }}</span>
            <span class="hint block">{{ k.count }} words</span>
          </NuxtLink>
        </template>

        <template #once="{ item: k }">
          <NuxtLink
            :to="kanjiPath(k.char)"
            data-testid="kanji-link"
            lang="ja"
            no-prefetch
            class="season-chip season-card index-chip"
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
import { kanjiIn } from "~~/shared/japanese";
import type { Search } from "~~/shared/search-text";
import { usePageSeo } from "../../composables/usePageSeo";
import { useKanjiIndex } from "../../composables/useKanji";
import { kanjiPath } from "../../utils/seo";
import { CHIP, CHIP_OFF, CHIP_ON } from "../../utils/chip";
import { SOURCES } from "~~/shared/sources";
import { computed } from "vue";
import { useRoute } from "#app";
import type { KanjiSummary } from "~~/types/index";
import {
  KANJI_UNGRADED_GROUP,
  KANJI_UNGRADED_LABEL,
  kanjiGradeGroup,
  kanjiGradeLabel,
} from "~~/shared/word-labels";

const { index, loading, error, refresh } = useKanjiIndex();

// How the index is grouped lives in the URL (?by=grade), so it is a link
// like any other and nothing is stored.
const route = useRoute();
const byGrade = computed(() => route.query.by === "grade");
const GROUPINGS = [
  { id: "count", label: "How often", grade: false, query: {} },
  { id: "grade", label: "School grade", grade: true, query: { by: "grade" } },
] as const;

/** A kanji answers a search that holds it (a pasted word finds each of its
 *  kanji) or that names its school grade ("2", "grade 2", "secondary"). The
 *  index holds no readings or meanings, so those cannot be searched here. */
const matchKanji = (k: KanjiSummary, { text }: Search): boolean => {
  const typed = kanjiIn(text);
  if (typed.length) return typed.includes(k.char);
  return gradeLabelOf(k).toLowerCase().includes(text);
};
const gradeLabelOf = (k: KanjiSummary): string => {
  const key = kanjiGradeGroup(k.grade);
  return key === KANJI_UNGRADED_GROUP
    ? KANJI_UNGRADED_LABEL
    : kanjiGradeLabel(key);
};

/** The kanji by KANJIDIC2 school grade, in teaching order; most used first
 *  within a grade, as the index already is. */
const gradeGroupsOf = (kanji: KanjiSummary[]) => {
  const groups = new Map<number, KanjiSummary[]>();
  for (const k of kanji) {
    const key = kanjiGradeGroup(k.grade);
    groups.set(key, [...(groups.get(key) ?? []), k]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([key, items]) => ({ key, label: gradeLabelOf(items[0]!), items }));
};

usePageSeo({
  title: "The kanji the words are written with",
  description:
    "Every kanji NipponDaily's words are spelled with, with KANJIDIC2's readings, meanings and school grade, and each word it turns up in.",
  path: SECTION_PATHS.kanji,
});
</script>
