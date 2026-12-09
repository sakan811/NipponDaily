<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-4xl py-12 sm:py-16 flex-1"
    >
      <NuxtLink
        :to="SECTION_PATHS.kanji"
        class="tap-row gap-1.5 text-sm text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400 mb-8"
      >
        <UIcon name="i-heroicons-arrow-left" class="w-4 h-4" />
        All kanji
      </NuxtLink>

      <TrendingFallback
        v-if="error"
        :error="error"
        :loading="loading"
        title="Unable to Load This Kanji"
        @retry="refresh()"
      />

      <article v-else-if="kanji" data-testid="kanji-detail" class="space-y-10">
        <TermHeader
          kicker="A kanji"
          :term="kanji.char"
          size="text-7xl sm:text-8xl"
          testid="kanji-char"
        >
          <p
            data-testid="kanji-meanings"
            class="text-lg text-stone-700 dark:text-stone-300 font-body-serif"
          >
            {{ kanji.meanings.join(", ") }}
          </p>
          <ul
            data-testid="kanji-facts"
            class="flex flex-wrap gap-2 text-sm text-stone-600 dark:text-stone-400"
          >
            <li
              class="season-chip border border-stone-300 dark:border-stone-700 px-3 py-1"
            >
              {{ kanji.strokeCount }}
              {{ kanji.strokeCount === 1 ? "stroke" : "strokes" }}
            </li>
            <li
              v-if="kanji.grade"
              class="season-chip border border-stone-300 dark:border-stone-700 px-3 py-1"
            >
              {{ kanjiGradeLabel(kanji.grade) }}
            </li>
            <li
              v-if="kanji.freq"
              class="season-chip border border-stone-300 dark:border-stone-700 px-3 py-1"
            >
              No. {{ kanji.freq }} of
              {{ KANJI_FREQ_RANKS.toLocaleString("en-US") }} in newspapers
            </li>
          </ul>
          <div
            role="group"
            aria-label="Test yourself"
            data-testid="kanji-practice"
            class="flex flex-wrap items-center gap-2"
          >
            <span class="kicker mr-1 text-stone-600 dark:text-stone-400"
              >Test yourself</span
            >
            <PracticeToggle
              testid="kanji-hide-readings"
              label="Hide the readings"
              :pressed="hideReadings"
              @toggle="hideReadings = !hideReadings"
            />
          </div>
        </TermHeader>

        <section
          class="grid gap-8 sm:grid-cols-2"
          aria-labelledby="read-heading"
        >
          <div class="space-y-2">
            <h2 id="read-heading" class="section-title">
              {{ KANJI_TERMS.onyomi.label }}
            </h2>
            <p
              data-testid="kanji-on-help"
              class="text-xs text-stone-600 dark:text-stone-400"
            >
              <JaText :text="KANJI_TERMS.onyomi.description" />
            </p>
            <p
              v-if="kanji.on.length && hideReadings"
              data-testid="kanji-on-hidden"
              class="text-xl font-serif text-stone-600 dark:text-stone-400"
            >
              <span aria-hidden="true">＿＿</span
              ><span class="sr-only">Hidden</span>
            </p>
            <p
              v-else-if="kanji.on.length"
              data-testid="kanji-on"
              lang="ja"
              class="text-xl font-serif text-primary-600 dark:text-primary-400"
            >
              {{ kanji.on.join("、") }}
            </p>
            <p v-else class="text-stone-600 dark:text-stone-400">
              None listed.
            </p>
          </div>
          <div class="space-y-2">
            <h2 class="section-title">{{ KANJI_TERMS.kunyomi.label }}</h2>
            <p
              data-testid="kanji-kun-help"
              class="text-xs text-stone-600 dark:text-stone-400"
            >
              <JaText :text="KANJI_TERMS.kunyomi.description" />
            </p>
            <p
              v-if="kanji.kun.length && hideReadings"
              data-testid="kanji-kun-hidden"
              class="text-xl font-serif text-stone-600 dark:text-stone-400"
            >
              <span aria-hidden="true">＿＿</span
              ><span class="sr-only">Hidden</span>
            </p>
            <p
              v-else-if="kanji.kun.length"
              data-testid="kanji-kun"
              lang="ja"
              class="text-xl font-serif text-primary-600 dark:text-primary-400"
            >
              {{ kanji.kun.join("、") }}
            </p>
            <p v-else class="text-stone-600 dark:text-stone-400">
              None listed.
            </p>
            <p
              v-if="kanji.kun.some((r) => r.includes('.'))"
              class="text-xs text-stone-600 dark:text-stone-400"
            >
              A dot marks where the okurigana begin: the kana written after the
              kanji to spell the rest of the word.
            </p>
          </div>
        </section>

        <section class="space-y-3" aria-labelledby="strokes-heading">
          <h2 id="strokes-heading" class="section-title">Stroke order</h2>
          <p
            v-if="!kanji.strokes"
            data-testid="kanji-no-strokes"
            class="text-stone-600 dark:text-stone-400 font-body-serif"
          >
            We don't have the data for this section. KanjiVG and KANJIDIC2 do
            not count the same number of strokes for this kanji, so none is
            drawn.
          </p>
          <template v-else>
            <KanjiStrokes :strokes="kanji.strokes" />
            <p class="text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
              <RichText :text="SOURCES.kanjivg.credit" />
            </p>
          </template>
        </section>

        <section
          v-if="kanji.components?.length"
          class="space-y-3"
          aria-labelledby="components-heading"
        >
          <h2 id="components-heading" class="section-title">
            Shapes inside it
          </h2>
          <p class="text-sm text-stone-600 dark:text-stone-400 max-w-3xl">
            The shapes {{ SOURCES.edrdg.holderShort }}'s KRADFILE lists
            <span lang="ja">{{ kanji.char }}</span> as containing. It is a
            lookup aid for finding a kanji by its parts: it says what the
            character contains, not where it comes from, and a shape need not be
            a kanji.
          </p>
          <ul data-testid="kanji-components" class="space-y-2">
            <li
              v-for="c in kanji.components"
              :key="c.text"
              data-testid="kanji-component"
              class="flex flex-wrap items-baseline gap-x-3 gap-y-1"
            >
              <NuxtLink
                v-if="c.isKanji"
                :to="kanjiPath(c.text)"
                lang="ja"
                class="tap-target touch:inline-flex touch:items-center touch:justify-center font-serif text-2xl font-bold text-stone-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400"
                >{{ c.text }}</NuxtLink
              >
              <span
                v-else
                lang="ja"
                class="font-serif text-2xl font-bold text-stone-900 dark:text-white"
                >{{ c.text }}</span
              >
              <span
                v-if="c.also.length"
                class="text-sm text-stone-600 dark:text-stone-400"
              >
                also in
                <template v-for="(other, i) in c.also" :key="other"
                  ><NuxtLink
                    :to="kanjiPath(other)"
                    lang="ja"
                    class="font-serif text-base text-primary-600 dark:text-primary-400 hover:underline"
                    >{{ other }}</NuxtLink
                  ><template v-if="i < c.also.length - 1"
                    >&nbsp;</template
                  ></template
                ><template v-if="c.alsoCount > c.also.length">
                  and {{ c.alsoCount - c.also.length }} more</template
                >
              </span>
            </li>
          </ul>
        </section>

        <section class="space-y-3" aria-labelledby="words-heading">
          <h2 id="words-heading" class="section-title">
            Written with <span lang="ja">{{ kanji.char }}</span>
            <span
              class="text-sm font-sans font-normal text-stone-600 dark:text-stone-400"
              >{{ kanji.count }} {{ wordNoun(kanji.count) }}</span
            >
          </h2>
          <p class="text-sm text-stone-600 dark:text-stone-400">
            Grouped by JLPT level, easiest first, and oldest first within a
            level. A word is tagged On'yomi or Kun'yomi where one of its own
            parts is this kanji and that part's reading is one of the readings
            above; where it is not, no tag is shown.
          </p>
          <section
            v-for="group in byLevel"
            :key="group.level"
            class="space-y-2"
            data-testid="kanji-level"
            :aria-label="`JLPT ${group.level}`"
          >
            <h3 class="kicker text-stone-600 dark:text-stone-400">
              JLPT {{ group.level }} ·
              {{ group.words.length }}
              {{ wordNoun(group.words.length) }}
            </h3>
            <ul class="space-y-2">
              <li v-for="w in group.words" :key="w.date">
                <NuxtLink
                  :to="`/words/${w.date}`"
                  data-testid="kanji-word"
                  class="season-box season-card flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-3"
                >
                  <span lang="ja" class="text-2xl font-serif font-bold">{{
                    w.term
                  }}</span>
                  <span
                    v-if="!hideReadings"
                    lang="ja"
                    class="text-primary-600 dark:text-primary-400"
                    >{{ w.kana }}</span
                  >
                  <span
                    v-if="w.readingKind && !hideReadings"
                    data-testid="kanji-word-kind"
                    class="kicker border border-stone-300 dark:border-stone-700 px-1.5 text-stone-600 dark:text-stone-400"
                    >{{
                      KANJI_TERMS[w.readingKind === "on" ? "onyomi" : "kunyomi"]
                        .label
                    }}</span
                  >
                  <span class="text-sm text-stone-600 dark:text-stone-400">{{
                    w.meaning
                  }}</span>
                </NuxtLink>
              </li>
            </ul>
          </section>
          <p
            v-if="kanji.isPart"
            data-testid="kanji-part-link"
            class="text-sm text-stone-600 dark:text-stone-400"
          >
            Some of these words show it as a part of their “Taken apart” row:
            see
            <NuxtLink
              :to="partPath(kanji.char)"
              class="underline hover:text-primary-600 dark:hover:text-primary-400"
              >the words taken apart with
              <span lang="ja">{{ kanji.char }}</span></NuxtLink
            >.
          </p>
        </section>

        <p class="text-xs text-stone-600 dark:text-stone-400 max-w-2xl">
          <RichText :text="SOURCES.edrdg.credit" /> A word does not always use
          every reading or meaning listed for its kanji.
        </p>
      </article>

      <div v-else class="space-y-4" aria-busy="true">
        <USkeleton class="h-6 w-48" />
        <USkeleton class="h-24 w-48" />
        <USkeleton class="h-64 w-full" />
      </div>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { SECTION_PATHS } from "~~/shared/nav";
import { KANJI_FREQ_RANKS } from "~~/shared/limits";
import AppShell from "../../components/AppShell.vue";
import { computed, ref, watch } from "vue";
import { useRoute } from "#app";
import KanjiStrokes from "../../components/KanjiStrokes.vue";
import RichText from "../../components/RichText.vue";
import TermHeader from "../../components/TermHeader.vue";
import TrendingFallback from "../../components/TrendingFallback.vue";
import { usePageSeo } from "../../composables/usePageSeo";
import { useKanji } from "../../composables/useKanji";
import { kanjiPath, partPath } from "../../utils/seo";
import { wordNoun } from "~~/shared/count";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { SOURCES } from "~~/shared/sources";
import { KANJI_TERMS, kanjiGradeLabel } from "~~/shared/word-labels";
import JaText from "../../components/JaText.vue";
import PracticeToggle from "../../components/PracticeToggle.vue";

const route = useRoute();
// Linked kanji stay on this same page component, so follow the route param.
const char = computed(() => String(route.params.char ?? ""));
const { kanji, loading, error, refresh } = useKanji(char);

// Practice only: lives on this page and resets with the next kanji.
const hideReadings = ref(false);
watch(char, () => {
  hideReadings.value = false;
});

/** The words written with it, by JLPT level, easiest first; empty levels left out. */
const byLevel = computed(() =>
  JLPT_LEVELS.map((level) => ({
    level,
    words: (kanji.value?.words ?? []).filter((w) => w.level === level),
  })).filter((group) => group.words.length),
);

usePageSeo({
  title: () =>
    kanji.value
      ? `${char.value}: ${kanji.value.meanings.slice(0, 3).join(", ")}`
      : `${char.value}: the words written with it`,
  description: () =>
    kanji.value
      ? `${char.value} (${[...kanji.value.on, ...kanji.value.kun].slice(0, 4).join(", ")}): ${kanji.value.meanings.slice(0, 4).join(", ")}. In ${kanji.value.count} ${wordNoun(kanji.value.count)} on NipponDaily.`
      : `The words NipponDaily has shown that are written with ${char.value}.`,
  path: () => kanjiPath(char.value),
  noindex: () => !kanji.value,
});
</script>
