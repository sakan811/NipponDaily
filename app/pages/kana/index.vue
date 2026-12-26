<template>
  <AppShell>
    <div
      class="relative z-10 container mx-auto page-gutter max-w-5xl pt-6 pb-16 sm:pt-12 flex-1"
    >
      <!-- Intro -->
      <PageHero kicker="The Kana Guide" title="Hiragana &amp; Katakana">
        Two scripts, one sound system. Every kana below is grouped with its
        same-sounding partner in the other script, plus a shape mnemonic to make
        it stick — study the pair together, see how each is drawn, then meet
        them in a real word each day.
      </PageHero>
      <UButton
        data-testid="kana-cards-top"
        label="Practise with flashcards"
        class="mt-5"
        :to="KANA_CARDS_PATH"
        color="primary"
        size="lg"
        icon="i-heroicons-rectangle-stack"
      />

      <!-- The whole chart at a glance: each sound jumps to its card below. -->
      <nav
        data-testid="kana-chart"
        aria-label="Chart of the base sounds"
        class="mt-8 mx-auto grid max-w-xl grid-cols-5 gap-1 sm:gap-1.5"
      >
        <a
          v-for="entry in chart"
          :key="entry.romaji"
          :href="`#kana-${entry.romaji}`"
          :style="{ gridColumnStart: entry.column }"
          class="charm charm--tile flex min-h-11 flex-col items-center justify-center py-1 no-underline"
          @click="openTarget(`kana-${entry.romaji}`)"
        >
          <span
            lang="ja"
            class="font-serif text-lg sm:text-2xl leading-tight text-stone-900 dark:text-white"
            >{{ entry.hiragana }} {{ entry.katakana }}</span
          >
          <span
            class="text-xs leading-tight text-primary-600 dark:text-primary-400"
            >{{ entry.romaji }}</span
          >
        </a>
      </nav>

      <!-- Why two scripts -->
      <section class="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-10">
        <OmamoriCharm>
          <div class="space-y-2">
            <div class="flex items-center gap-2">
              <UBadge color="primary" variant="soft" size="sm">Hiragana</UBadge>
              <span
                class="font-serif text-xl text-stone-800 dark:text-stone-100"
                ><span lang="ja">ひらがな</span> — rounded, native</span
              >
            </div>
            <p
              class="text-sm leading-relaxed text-stone-700 dark:text-stone-300"
            >
              Used for native Japanese words, grammar particles (<span lang="ja"
                >は, を, が</span
              >), and verb/adjective endings. It's the first script Japanese
              children learn, and every kanji can be spelled out in it if you
              don't know the character.
            </p>
          </div>
        </OmamoriCharm>
        <OmamoriCharm>
          <div class="space-y-2">
            <div class="flex items-center gap-2">
              <UBadge
                color="secondary"
                variant="soft"
                size="sm"
                class="text-secondary-700! dark:text-secondary-300!"
                >Katakana</UBadge
              >
              <span
                class="font-serif text-xl text-stone-800 dark:text-stone-100"
                ><span lang="ja">カタカナ</span> — angular, foreign</span
              >
            </div>
            <p
              class="text-sm leading-relaxed text-stone-700 dark:text-stone-300"
            >
              Used for loanwords borrowed from other languages (<span
                lang="ja"
                >{{ KATAKANA_EXAMPLE.term }}</span
              >, {{ KATAKANA_EXAMPLE.meaning }}), foreign names, onomatopoeia,
              and for emphasis — the rough equivalent of italics in English.
            </p>
          </div>
        </OmamoriCharm>
      </section>

      <!-- The sections; stays in view below the header -->
      <JumpNav
        class="mt-8"
        :items="contentLinks"
        aria-label="Sections of this page"
        testid="kana-contents"
      />

      <div class="rule-double my-10 sm:my-14" />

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
          <p class="text-sm text-stone-700 dark:text-stone-300 font-sans">
            Grouped by row (gojūon order) — the same order dictionaries and
            phone-typing use.
          </p>
        </div>

        <PhoneFold
          v-for="group in kanaRows"
          :id="`row-${group.row}`"
          :key="group.row"
          :open="openRows.has(group.row)"
          testid="kana-row"
          class="space-y-4 max-sm:mb-2!"
          @update:open="(open) => setRow(group.row, open)"
        >
          <template #label
            >{{ group.row }}-row
            <span lang="ja" class="font-serif">{{
              group.entries.map((e) => e.hiragana).join(" ")
            }}</span></template
          >
          <p
            class="kicker mb-4 max-sm:hidden text-stone-700 dark:text-stone-300"
          >
            {{ group.row }}-row
          </p>
          <div class="grid grid-cols-2 lg:grid-cols-5 gap-x-3 gap-y-4">
            <OmamoriCharm
              v-for="(entry, entryIndex) in group.entries"
              :id="`kana-${entry.romaji}`"
              :key="entry.romaji"
              :index="entryIndex"
              mark="学"
              still
              class="below-header min-w-0 max-lg:last:odd:col-span-2 max-sm:[--face-pad:0.9rem_0.55rem_0.8rem]!"
            >
              <div class="space-y-2">
                <p
                  class="font-serif text-base font-bold text-primary-600 dark:text-primary-400 tracking-wide uppercase"
                >
                  {{ entry.romaji }}
                </p>
                <p class="flex flex-wrap items-center gap-x-3">
                  <NuxtLink
                    v-for="kana in [entry.hiragana, entry.katakana]"
                    :key="kana"
                    :to="explorePath({ q: kana })"
                    lang="ja"
                    class="font-serif text-5xl sm:text-6xl lg:text-5xl xl:text-6xl leading-tight text-stone-900 dark:text-white no-underline hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                    >{{ kana }}</NuxtLink
                  >
                </p>
                <p
                  v-for="[kana, mnemonic] in [
                    [entry.hiragana, entry.hiraganaMnemonic],
                    [entry.katakana, entry.katakanaMnemonic],
                  ]"
                  :key="kana"
                  class="text-sm leading-snug wrap-anywhere text-stone-700 dark:text-stone-300"
                >
                  <span lang="ja" class="font-serif font-bold">{{
                    kana
                  }}</span>{{ " " }}<JaText :text="mnemonic!" />
                </p>
                <KanaStrokes
                  v-for="kana in [entry.hiragana, entry.katakana]"
                  :key="`strokes-${kana}`"
                  :kana="kana"
                />
              </div>
            </OmamoriCharm>
          </div>
        </PhoneFold>
      </section>

      <div class="rule-double my-10 sm:my-14" />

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
            <p class="text-sm text-stone-700 dark:text-stone-300 font-sans">
              {{ section.blurb }}
            </p>
          </div>

          <div class="grid grid-cols-1 gap-6" :class="section.columns">
            <OmamoriCharm
              v-for="(group, groupIndex) in section.groups"
              :key="group.title"
              :index="groupIndex"
            >
              <div class="space-y-2">
                <h3 class="font-serif font-bold text-stone-900 dark:text-white">
                  <JaText :text="group.title" />
                </h3>
                <p
                  class="text-sm leading-relaxed text-stone-700 dark:text-stone-300"
                >
                  <JaText :text="group.description" />
                </p>
                <p class="text-xs text-stone-700 dark:text-stone-300 italic">
                  <NuxtLink
                    :to="`/words/${group.example.word.date}`"
                    class="underline underline-offset-2 hover:text-primary-600 dark:hover:text-primary-400"
                    ><span lang="ja">{{ wordLabel(group.example.word) }}</span>
                    “{{ group.example.word.meaning }}”</NuxtLink
                  >: <JaText :text="group.example.note" />
                </p>
                <div
                  v-for="accent in group.example.word.pitch ?? []"
                  :key="accent"
                  data-testid="kana-example-pitch"
                  class="flex flex-wrap items-center gap-x-2 text-base font-serif text-stone-800 dark:text-stone-200"
                >
                  <PitchDiagram
                    :kana="group.example.word.kana"
                    :accent="accent"
                  />
                  <span
                    class="text-xs font-sans text-stone-600 dark:text-stone-400"
                    >{{ pitchLabelOf(group.example.word.kana, accent) }}</span
                  >
                </div>
              </div>
            </OmamoriCharm>
          </div>
        </section>

        <div class="rule-double my-10 sm:my-14" />
      </template>

      <!-- Where the strokes and the accents come from -->
      <p
        data-testid="kana-credits"
        class="mx-auto max-w-2xl space-y-2 text-xs text-stone-600 dark:text-stone-400"
      >
        <RichText :text="SOURCES.kanjivg.credit" />{{ " "
        }}<RichText :text="SOURCES.kanjium.credit" />
      </p>

      <div class="rule-double my-10 sm:my-14" />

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
          class="text-sm sm:text-base leading-relaxed text-stone-700 dark:text-stone-300 font-body-serif"
        >
          Every word on NipponDaily is written out with its kana reading, so the
          {{ baseSounds }} sounds above are the key to reading each entry's
          “Taken apart” breakdown.
        </p>
        <div class="flex flex-wrap gap-3 justify-center pt-2">
          <UButton
            data-testid="kana-cards-cta"
            label="Practise the Kana"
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
import { nextTick, onMounted, ref, watch } from "vue";
import { useRoute } from "#app";
import { KANA_CARDS_PATH, SECTION_PATHS } from "~~/shared/nav";
import AppShell from "../../components/AppShell.vue";
import PageHero from "../../components/PageHero.vue";
import { usePageSeo } from "../../composables/usePageSeo";
import { explorePath } from "../../utils/seo";
import PhoneFold from "../../components/PhoneFold.vue";
import OmamoriCharm from "../../components/OmamoriCharm.vue";
import JaText from "../../components/JaText.vue";
import JumpNav from "../../components/JumpNav.vue";
import KanaStrokes from "../../components/KanaStrokes.vue";
import PitchDiagram from "../../components/PitchDiagram.vue";
import { pitchLabelOf } from "../../utils/pitch";
import RichText from "../../components/RichText.vue";
import { SOURCES } from "~~/shared/sources";
import {
  KANA_ROWS,
  DAKUTEN_GROUPS,
  DIGRAPH_GROUPS,
  KATAKANA_EXAMPLE,
  type KanaWord,
} from "../../data/kana-guide";

const kanaRows = KANA_ROWS;
/** The rows a phone has unfolded. A sound picked in the chart opens its own. */
const openRows = ref(new Set<string>());
const setRow = (row: string, open: boolean) => {
  const next = new Set(openRows.value);
  if (open) next.add(row);
  else next.delete(row);
  openRows.value = next;
};
const route = useRoute();
const openTarget = async (id = route?.hash?.slice(1)) => {
  const row = kanaRows.find((r) =>
    r.entries.some((e) => `kana-${e.romaji}` === id),
  )?.row;
  if (!row || openRows.value.has(row)) return;
  setRow(row, true);
  await nextTick();
  document.getElementById(id!)?.scrollIntoView?.();
};
onMounted(() => openTarget());
watch(
  () => route?.hash,
  () => openTarget(),
  { flush: "post" },
);
/** The sounds of every row, each under its vowel as in a printed chart. */
const chart = KANA_ROWS.flatMap((r) =>
  r.entries.map((entry) => ({
    ...entry,
    column: Math.max(1, "aiueo".indexOf(entry.romaji.at(-1)!) + 1),
  })),
);
/** 鍵（かぎ）; a word spelled in kana alone is not repeated. */
const wordLabel = ({ term, kana }: KanaWord) =>
  term === kana ? term : `${term}（${kana}）`;
const baseSounds = KANA_ROWS.reduce((n, r) => n + r.entries.length, 0);
// Two sections of the same shape: a heading, a line, and a grid of charms.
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
