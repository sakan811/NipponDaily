<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-5xl py-16 flex-1"
    >
      <!-- Intro -->
      <PageHero kicker="The Kana Guide" title="Hiragana &amp; Katakana">
        Two scripts, one sound system. Every kana below is grouped with its
        same-sounding partner in the other script, plus a shape mnemonic to make
        it stick — study the pair together, then meet them in a real word each
        day.
      </PageHero>

      <!-- Why two scripts -->
      <section class="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-10">
        <EmaPlaque>
          <div class="space-y-2">
            <div class="flex items-center gap-2">
              <UBadge color="primary" variant="soft" size="sm">Hiragana</UBadge>
              <span
                class="font-serif text-xl text-stone-800 dark:text-stone-100"
                ><span lang="ja">ひらがな</span> — rounded, native</span
              >
            </div>
            <p
              class="text-sm leading-relaxed text-stone-600 dark:text-stone-400"
            >
              Used for native Japanese words, grammar particles (<span lang="ja"
                >は, を, が</span
              >), and verb/adjective endings. It's the first script Japanese
              children learn, and every kanji can be spelled out in it if you
              don't know the character.
            </p>
          </div>
        </EmaPlaque>
        <EmaPlaque>
          <div class="space-y-2">
            <div class="flex items-center gap-2">
              <UBadge color="secondary" variant="soft" size="sm"
                >Katakana</UBadge
              >
              <span
                class="font-serif text-xl text-stone-800 dark:text-stone-100"
                ><span lang="ja">カタカナ</span> — angular, foreign</span
              >
            </div>
            <p
              class="text-sm leading-relaxed text-stone-600 dark:text-stone-400"
            >
              Used for loanwords borrowed from other languages (<span
                lang="ja"
                >{{ KATAKANA_EXAMPLE.term }}</span
              >, {{ KATAKANA_EXAMPLE.meaning }}), foreign names, onomatopoeia,
              and for emphasis — the rough equivalent of italics in English.
            </p>
          </div>
        </EmaPlaque>
      </section>

      <!-- The sections; stays in view below the header -->
      <JumpNav
        class="mt-8"
        :items="contentLinks"
        aria-label="Sections of this page"
        testid="kana-contents"
      />

      <div class="rule-double my-16" />

      <!-- Gojuon table -->
      <section class="space-y-10" aria-labelledby="base-sounds-heading">
        <div class="text-center max-w-lg mx-auto space-y-3">
          <h2
            id="base-sounds-heading"
            class="below-header text-3xl font-serif font-bold text-stone-900 dark:text-white"
          >
            The {{ baseSounds }} Base Sounds
          </h2>
          <div class="rule-double max-w-[120px] mx-auto" />
          <p class="text-sm text-stone-600 dark:text-stone-400 font-sans">
            Grouped by row (gojūon order) — the same order dictionaries and
            phone-typing use.
          </p>
        </div>

        <div v-for="group in kanaRows" :key="group.row" class="space-y-4">
          <p class="kicker text-stone-600 dark:text-stone-400">
            {{ group.row }}-row
          </p>
          <div class="grid grid-cols-2 lg:grid-cols-5 gap-x-3 gap-y-4">
            <OmamoriCharm
              v-for="(entry, entryIndex) in group.entries"
              :key="entry.romaji"
              :index="entryIndex"
              mark="学"
              class="min-w-0 max-lg:last:odd:col-span-2 max-sm:[--face-pad:0.9rem_0.55rem_0.8rem]!"
            >
              <div class="space-y-1 sm:space-y-3">
                <p
                  class="font-serif text-sm font-bold text-primary-600 dark:text-primary-400 tracking-wide uppercase"
                >
                  {{ entry.romaji }}
                </p>

                <div
                  class="flex flex-col items-start gap-1 sm:flex-row sm:gap-2"
                >
                  <NuxtLink
                    :to="explorePath({ q: entry.hiragana })"
                    lang="ja"
                    class="tap-target touch:flex touch:items-center touch:justify-center font-serif text-3xl leading-none text-stone-900 dark:text-white shrink-0 no-underline hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                    >{{ entry.hiragana }}</NuxtLink
                  >
                  <p
                    class="text-sm leading-snug sm:leading-relaxed wrap-anywhere text-stone-600 dark:text-stone-400"
                  >
                    <JaText :text="entry.hiraganaMnemonic" />
                  </p>
                </div>

                <div
                  class="border-t border-stone-100 dark:border-stone-800/80"
                />

                <div
                  class="flex flex-col items-start gap-1 sm:flex-row sm:gap-2"
                >
                  <NuxtLink
                    :to="explorePath({ q: entry.katakana })"
                    lang="ja"
                    class="tap-target touch:flex touch:items-center touch:justify-center font-serif text-3xl leading-none text-stone-900 dark:text-white shrink-0 no-underline hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                    >{{ entry.katakana }}</NuxtLink
                  >
                  <p
                    class="text-sm leading-snug sm:leading-relaxed wrap-anywhere text-stone-600 dark:text-stone-400"
                  >
                    <JaText :text="entry.katakanaMnemonic" />
                  </p>
                </div>
              </div>
            </OmamoriCharm>
          </div>
        </div>
      </section>

      <div class="rule-double my-16" />

      <template v-for="section in kanaSections" :key="section.title">
        <section class="space-y-6" :aria-labelledby="section.id">
          <div class="text-center max-w-lg mx-auto space-y-3">
            <h2
              :id="section.id"
              class="below-header text-3xl font-serif font-bold text-stone-900 dark:text-white"
            >
              {{ section.title }}
            </h2>
            <div class="rule-double max-w-[120px] mx-auto" />
            <p class="text-sm text-stone-600 dark:text-stone-400 font-sans">
              {{ section.blurb }}
            </p>
          </div>

          <div class="grid grid-cols-1 gap-6" :class="section.columns">
            <EmaPlaque
              v-for="(group, groupIndex) in section.groups"
              :key="group.title"
              :index="groupIndex"
            >
              <div class="space-y-2">
                <h3 class="font-serif font-bold text-stone-900 dark:text-white">
                  <JaText :text="group.title" />
                </h3>
                <p
                  class="text-sm leading-relaxed text-stone-600 dark:text-stone-400"
                >
                  <JaText :text="group.description" />
                </p>
                <p class="text-xs text-stone-600 dark:text-stone-400 italic">
                  <NuxtLink
                    :to="`/words/${group.example.word.date}`"
                    class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                    ><span lang="ja">{{ wordLabel(group.example.word) }}</span>
                    “{{ group.example.word.meaning }}”</NuxtLink
                  >: <JaText :text="group.example.note" />
                </p>
              </div>
            </EmaPlaque>
          </div>
        </section>

        <div class="rule-double my-16" />
      </template>

      <!-- CTA -->
      <section
        class="space-y-6 max-w-2xl mx-auto text-center"
        aria-labelledby="practice-heading"
      >
        <h2
          id="practice-heading"
          class="below-header text-3xl font-serif font-bold text-stone-900 dark:text-white"
        >
          Put It Into Practice
        </h2>
        <div class="rule-double max-w-[120px] mx-auto" />
        <p
          class="text-sm sm:text-base leading-relaxed text-stone-600 dark:text-stone-400 font-body-serif"
        >
          Every word on NipponDaily is written out with its kana reading, so the
          {{ baseSounds }} sounds above are the key to reading each entry's
          “Taken apart” breakdown.
        </p>
        <div class="flex flex-wrap gap-3 justify-center pt-2">
          <UButton
            data-testid="kana-cards-cta"
            label="Practice the Kana"
            :to="KANA_CARDS_PATH"
            color="primary"
            variant="outline"
            size="lg"
            icon="i-heroicons-rectangle-stack"
          />
          <UButton
            data-testid="kana-word-cta"
            label="Read Today's Word"
            to="/"
            color="primary"
            size="lg"
            icon="i-heroicons-arrow-right"
            trailing
          />
          <UButton
            label="Explore the Words"
            class="touch:min-h-11"
            :to="SECTION_PATHS.explore"
            color="gray"
            variant="ghost"
            size="md"
          />
        </div>
      </section>
    </div>
  </AppShell>
</template>

<script setup lang="ts">
import { KANA_CARDS_PATH, SECTION_PATHS } from "~~/shared/nav";
import AppShell from "../../components/AppShell.vue";
import PageHero from "../../components/PageHero.vue";
import { usePageSeo } from "../../composables/usePageSeo";
import { explorePath } from "../../utils/seo";
import EmaPlaque from "../../components/EmaPlaque.vue";
import OmamoriCharm from "../../components/OmamoriCharm.vue";
import JaText from "../../components/JaText.vue";
import JumpNav from "../../components/JumpNav.vue";
import {
  KANA_ROWS,
  DAKUTEN_GROUPS,
  DIGRAPH_GROUPS,
  KATAKANA_EXAMPLE,
  type KanaWord,
} from "../../data/kana-guide";

const kanaRows = KANA_ROWS;
/** 鍵（かぎ）; a word spelled in kana alone is not repeated. */
const wordLabel = ({ term, kana }: KanaWord) =>
  term === kana ? term : `${term}（${kana}）`;
const baseSounds = KANA_ROWS.reduce((n, r) => n + r.entries.length, 0);
// Two sections of the same shape: a heading, a line, and a grid of plaques.
const kanaSections = [
  {
    id: "voicing-heading",
    title: "Voicing Marks",
    short: "Voicing",
    blurb:
      "Small marks that turn a base kana into a related sound — no new shapes to memorize.",
    groups: DAKUTEN_GROUPS,
    columns: "sm:grid-cols-2",
  },
  {
    id: "combos-heading",
    title: "Combos & Small Kana",
    short: "Combos",
    blurb:
      "The remaining pieces that let kana spell out any sound in the language.",
    groups: DIGRAPH_GROUPS,
    columns: "sm:grid-cols-3",
  },
];

/** The page's sections, in order, for its contents nav. */
const contentLinks = [
  { href: "#base-sounds-heading", label: "Sounds" },
  ...kanaSections.map((s) => ({ href: `#${s.id}`, label: s.short })),
  { href: "#practice-heading", label: "Practice" },
];

usePageSeo({
  title: "Hiragana & Katakana",
  description: `The ${baseSounds} hiragana and katakana, side by side, each with a shape mnemonic.`,
  path: SECTION_PATHS.kana,
});
</script>
