<template>
  <article data-testid="word-entry" class="space-y-10">
    <!-- The word -->
    <header class="space-y-4">
      <p class="kicker text-primary-600 dark:text-primary-400">
        First opened {{ formatLongDate(entry.date) }}
      </p>
      <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
        <h1
          data-testid="word-term"
          lang="ja"
          class="text-6xl sm:text-7xl font-serif font-bold text-stone-900 dark:text-white leading-none"
        >
          {{ entry.term }}
        </h1>
        <p
          data-testid="word-kana"
          lang="ja"
          class="text-2xl sm:text-3xl font-serif text-primary-600 dark:text-primary-400 pb-1"
        >
          {{ entry.kana }}
        </p>
      </div>
      <ul
        v-if="pitches.length"
        data-testid="word-pitch"
        aria-label="Pitch accent"
        class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xl font-serif text-stone-800 dark:text-stone-200"
      >
        <li
          v-for="p in pitches"
          :key="p.accent"
          class="flex items-center gap-3"
        >
          <span aria-hidden="true" lang="ja" class="flex">
            <span
              v-for="(mora, i) in p.morae"
              :key="i"
              class="border-t-2 px-0.5"
              :class="
                p.contour[i] ? 'border-primary-500' : 'border-transparent'
              "
              >{{ mora
              }}<span
                v-if="i + 1 === p.accent"
                class="text-primary-600 dark:text-primary-400"
                >↓</span
              ></span
            >
          </span>
          <span class="text-xs font-sans text-stone-600 dark:text-stone-400">{{
            p.description
          }}</span>
        </li>
      </ul>
      <HintList
        v-if="pitches.length"
        testid="word-pitch-hints"
        class="max-w-3xl"
        :items="pitches.map((p) => ({ text: p.hint }))"
      />
      <div
        v-if="disagreement"
        data-testid="word-pitch-disagreement"
        class="text-sm text-stone-600 dark:text-stone-400 max-w-3xl space-y-1"
      >
        <p>
          The two sources behind the pitch accent disagree about this word, so
          an accent is shown only where they give the same one.
        </p>
        <ul class="list-disc pl-5">
          <li v-for="side in disagreement" :key="side.source">
            {{ side.source }}: {{ side.text }}
          </li>
        </ul>
      </div>
      <p
        v-if="!pitches.length && !disagreement"
        data-testid="word-no-pitch"
        class="text-sm text-stone-600 dark:text-stone-400"
      >
        Pitch accent: {{ NO_DATA }} No accent list gives this spelling and
        reading, or the two we check against disagree.
      </p>
      <p
        v-if="pitches.length"
        data-testid="word-pitch-help"
        class="hint max-w-3xl"
      >
        How to read it: a line over a kana means the voice is high there, and ↓
        marks where it drops. A kana with no line is low. With no ↓ the pitch
        stays high to the end and does not drop even on a following particle
        (が, は).
      </p>
      <p
        v-if="!covered"
        data-testid="word-meaning"
        class="text-lg sm:text-xl text-stone-700 dark:text-stone-300 font-body-serif"
      >
        {{ entry.meaning }}
      </p>
      <button
        v-else
        type="button"
        data-testid="word-reveal"
        class="season-box border border-dashed border-stone-400 dark:border-stone-600 px-4 py-2 text-lg text-stone-600 dark:text-stone-400 hover:border-primary-500"
        @click="covered = false"
      >
        Show the meaning
      </button>
      <button
        v-if="!covered"
        type="button"
        data-testid="word-cover"
        class="kicker text-sm! py-2 text-stone-600 dark:text-stone-400 underline hover:text-primary-600 dark:hover:text-primary-400"
        @click="covered = true"
      >
        Cover the meaning to test yourself
      </button>
      <div class="flex flex-wrap gap-2" data-testid="word-badges">
        <UBadge color="gray" variant="outline">JLPT {{ entry.level }}</UBadge>
        <UBadge
          v-if="common"
          data-testid="word-common"
          color="gray"
          variant="outline"
        >
          {{ FREQUENCY_GROUPS.common.label }}
        </UBadge>
        <UBadge
          v-for="tag in entry.pos"
          :key="tag"
          data-testid="word-pos"
          color="gray"
          variant="soft"
        >
          {{ tag }}
        </UBadge>
        <UBadge
          v-for="note in notes"
          :key="`${note.kind}-${note.tag}`"
          data-testid="word-note"
          :data-kind="note.kind"
          color="gray"
          variant="outline"
        >
          {{ note.tag }}
        </UBadge>
        <UBadge
          v-if="entry.stratum"
          :color="STRATUM_BADGE[entry.stratum]"
          variant="soft"
        >
          {{ WORD_STRATA[entry.stratum].native }} ·
          {{ WORD_STRATA[entry.stratum].label }}
        </UBadge>
        <UBadge
          v-for="p in entry.processes"
          :key="p"
          color="secondary"
          variant="outline"
        >
          {{ WORD_PROCESSES[p].label }}
        </UBadge>
      </div>
      <p v-if="common" data-testid="word-common-help" class="hint max-w-3xl">
        {{ FREQUENCY_GROUPS.common.label }}:
        {{ FREQUENCY_GROUPS.common.description }}
      </p>
      <HintList
        v-if="notes.length"
        testid="word-note-help"
        class="max-w-3xl"
        :items="notes.map((n) => ({ label: n.tag, text: n.title }))"
      />
      <nav
        data-testid="word-jump"
        aria-label="Jump to a section"
        class="flex flex-wrap gap-x-5 gap-y-1 text-sm text-stone-600 dark:text-stone-400"
      >
        <a
          href="#parts-heading"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >Taken apart</a
        >
        <a
          href="#examples-heading"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >In a sentence</a
        >
        <a
          href="#sources-heading"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >What Wiktionary says</a
        >
        <a
          v-if="hasLabels"
          href="#labels-heading"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >What the labels mean</a
        >
      </nav>
      <div class="rule-double max-w-[120px]" />
      <p
        v-if="entry.headline"
        data-testid="word-headline"
        class="text-xl sm:text-2xl font-serif italic leading-snug text-stone-800 dark:text-stone-200 max-w-3xl"
      >
        {{ entry.headline }}
      </p>
    </header>

    <!-- Taken apart -->
    <section class="space-y-4" aria-labelledby="parts-heading">
      <h2
        id="parts-heading"
        class="text-2xl font-serif font-bold text-stone-900 dark:text-white"
      >
        Taken apart
      </h2>
      <ol
        v-if="entry.morphemes.length"
        data-testid="word-morphemes"
        class="flex flex-wrap items-stretch gap-3"
      >
        <template v-for="(m, i) in entry.morphemes" :key="i">
          <li
            v-if="i > 0"
            aria-hidden="true"
            class="self-center text-2xl font-serif text-stone-600 dark:text-stone-400"
          >
            +
          </li>
          <li data-testid="word-morpheme" class="flex">
            <NuxtLink
              :to="partPath(m.text)"
              :aria-label="`${m.text}: every word taken apart with it`"
              class="season-box min-w-[7rem] border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900/50 px-4 py-3 text-center space-y-1 hover:border-primary-500 transition-colors"
            >
              <p
                lang="ja"
                class="text-3xl font-serif font-bold text-stone-900 dark:text-white"
              >
                {{ m.text }}
              </p>
              <p
                class="text-sm font-medium text-primary-600 dark:text-primary-400"
              >
                <span lang="ja">{{ m.reading }}</span>
                <span
                  v-if="m.base && m.base !== m.reading"
                  class="text-stone-600 dark:text-stone-400"
                  >(from {{ m.base }})</span
                >
              </p>
              <p class="text-xs text-stone-600 dark:text-stone-400">
                {{ m.meaning }}
              </p>
            </NuxtLink>
          </li>
        </template>
      </ol>
      <p
        v-if="entry.morphemes.length"
        class="text-xs text-stone-600 dark:text-stone-400"
      >
        Select a part to see every word so far that is taken apart with it.
      </p>
      <p
        v-if="fromKanjidic"
        data-testid="word-kanjidic-note"
        class="text-xs text-stone-600 dark:text-stone-400 max-w-3xl"
      >
        Wiktionary's text doesn't split this word, so each part is one of its
        kanji (with the okurigana written after it), with the reading and the
        dictionary meaning KANJIDIC2 gives that character — a word doesn't
        always use every sense of its kanji.
      </p>
      <p
        v-else-if="!entry.sources.length"
        data-testid="word-no-parts-data"
        class="text-stone-600 dark:text-stone-400 font-body-serif"
      >
        {{ NO_DATA }} Wiktionary has no Etymology section for this reading, and
        a split made without one would be a guess.
      </p>
      <p
        v-else-if="!entry.morphemes.length"
        data-testid="word-no-breakdown"
        class="text-stone-600 dark:text-stone-400 font-body-serif"
      >
        No breakdown is shown for this word:
        <template v-if="hedgedSplit">
          the only split Wiktionary offers is hedged (see the marked line
          below), and it doesn't spell the word — it describes where the sound
          may come from — so showing it as the word's parts would be a guess.
        </template>
        <template v-else>
          Wiktionary's text for it doesn't give a split that spells the word and
          joins to its reading, and any other split would be a guess.
        </template>
      </p>
      <p
        v-if="kanjiChars.length"
        data-testid="word-kanji"
        class="flex flex-wrap items-center gap-2 text-sm text-stone-600 dark:text-stone-400"
      >
        Written with
        <NuxtLink
          v-for="c in kanjiChars"
          :key="c"
          :to="kanjiPath(c)"
          :aria-label="`${c}: its readings, meanings and every word written with it`"
          class="season-chip inline-block border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900/50 px-2.5 py-0.5 font-serif text-lg text-stone-900 dark:text-white hover:border-primary-500 transition-colors"
          ><span lang="ja">{{ c }}</span></NuxtLink
        >
      </p>
    </section>

    <!-- In a sentence -->
    <section class="space-y-4" aria-labelledby="examples-heading">
      <h2
        id="examples-heading"
        class="text-2xl font-serif font-bold text-stone-900 dark:text-white"
      >
        In a sentence
      </h2>
      <button
        v-if="hasFurigana"
        type="button"
        data-testid="word-readings-toggle"
        :aria-pressed="!showReadings"
        class="kicker text-stone-600 dark:text-stone-400 underline hover:text-primary-600 dark:hover:text-primary-400"
        @click="showReadings = !showReadings"
      >
        {{
          showReadings ? "Hide the readings to practise" : "Show the readings"
        }}
      </button>
      <p
        v-if="!entry.examples?.length"
        data-testid="word-no-examples"
        class="text-stone-600 dark:text-stone-400 font-body-serif"
      >
        {{ NO_DATA }} The pinned Tatoeba export has no sentence with a
        translation that uses this word and passes our filter.
      </p>
      <ul
        v-if="entry.examples?.length"
        data-testid="word-examples"
        class="space-y-4 max-w-3xl"
      >
        <li
          v-for="ex in entry.examples"
          :key="ex.id"
          data-testid="word-example"
          class="border-l-2 border-primary-500/50 pl-3 space-y-1"
        >
          <p
            class="text-xl font-serif text-stone-900 dark:text-white [&_rt]:text-[0.5em] [&_rt]:text-stone-500 dark:[&_rt]:text-stone-400"
            :class="ex.furigana && showReadings ? 'leading-loose' : ''"
            lang="ja"
          >
            <template
              v-for="(piece, i) in sentencePieces(
                ex.ja,
                ex.form,
                showReadings ? ex.furigana : undefined,
              )"
              :key="i"
              ><component
                :is="piece.hit ? 'mark' : 'span'"
                :class="
                  piece.hit ? 'bg-primary-500/15 text-inherit px-0.5' : ''
                "
                ><ruby v-if="piece.reading"
                  >{{ piece.text }}<rp>(</rp><rt>{{ piece.reading }}</rt
                  ><rp>)</rp></ruby
                ><template v-else>{{ piece.text }}</template></component
              ></template
            >
          </p>
          <p
            class="text-base text-stone-700 dark:text-stone-300 font-body-serif"
          >
            {{ ex.en }}
          </p>
          <p class="text-xs text-stone-600 dark:text-stone-400">
            <a
              :href="tatoebaSentenceUrl(ex.id)"
              target="_blank"
              rel="noopener"
              class="underline hover:text-primary-600 dark:hover:text-primary-400"
              >Tatoeba #{{ ex.id }}</a
            >,
            <a
              :href="tatoebaSentenceUrl(ex.enId)"
              target="_blank"
              rel="noopener"
              class="underline hover:text-primary-600 dark:hover:text-primary-400"
              >translation #{{ ex.enId }}</a
            >
          </p>
        </li>
      </ul>
      <p
        v-if="entry.examples?.length"
        class="text-xs text-stone-600 dark:text-stone-400 max-w-3xl"
      >
        Sentences are from
        <a
          :href="SOURCES.tatoeba.url"
          target="_blank"
          rel="noopener"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ SOURCES.tatoeba.name }}</a
        >
        (<a
          :href="SOURCES.tatoeba.licence.url"
          target="_blank"
          rel="noopener"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ SOURCES.tatoeba.licence.name }}</a
        >), picked by fixed rules from a dated export and shown unchanged.
        Nobody has reviewed them one by one.
      </p>
    </section>

    <!-- What Wiktionary says -->
    <section class="space-y-4" aria-labelledby="sources-heading">
      <h2
        id="sources-heading"
        class="text-2xl font-serif font-bold text-stone-900 dark:text-white"
      >
        What Wiktionary says
      </h2>
      <p
        v-if="!entry.sources.length"
        data-testid="word-no-sources"
        class="text-stone-600 dark:text-stone-400 font-body-serif"
      >
        {{ NO_DATA }} The pinned Wiktionary dump has no Etymology section for
        this reading, so nothing is said about where the word comes from.
      </p>
      <p
        v-if="entry.sources.length"
        class="text-sm text-stone-600 dark:text-stone-400 max-w-3xl"
      >
        Quoted line by line from Wiktionary's Etymology section for this
        reading, taken from one dated dump so it can't change underneath us.
        Nothing below is paraphrased.
      </p>
      <div
        v-if="hedged"
        data-testid="word-uncertainty"
        class="season-box max-w-3xl border border-warning-500/40 bg-warning-500/10 px-4 py-3 text-sm text-stone-700 dark:text-stone-300"
      >
        <p class="kicker text-warning-600 dark:text-warning-400">Not settled</p>
        <p class="mt-1">
          Wiktionary itself hedges on part of this word's origin — those lines
          are marked below.
        </p>
      </div>
      <ul
        v-if="entry.sources.length"
        data-testid="word-sources"
        class="space-y-3 max-w-3xl"
      >
        <li
          v-for="(s, i) in entry.sources"
          :key="i"
          :class="[
            'border-l-2 pl-3 text-base leading-relaxed text-stone-700 dark:text-stone-300 font-body-serif',
            isHedged(s.quote)
              ? 'border-warning-500/70'
              : 'border-primary-500/50',
          ]"
        >
          <span
            v-if="isHedged(s.quote)"
            class="kicker mr-2 text-warning-600 dark:text-warning-400"
            >Hedged</span
          >“{{ s.quote }}”
        </li>
      </ul>
      <p
        v-if="entry.sources.length"
        class="text-xs text-stone-600 dark:text-stone-400"
      >
        Source:
        <a
          :href="wiktionaryUrl"
          target="_blank"
          rel="noopener"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >Wiktionary: {{ entry.term }} (dump of {{ entry.wiktionaryDump }})</a
        >, available under
        <a
          :href="SOURCES.wiktionary.licence.url"
          target="_blank"
          rel="noopener"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ SOURCES.wiktionary.licence.name }}</a
        >. Reading, meaning and part of speech from JMdict, and kanji readings
        from KANJIDIC2 ({{ SOURCES.edrdg.holderShort }}).
      </p>
      <details
        v-if="entry.otherReadings?.length"
        data-testid="word-other-readings"
        class="max-w-3xl text-sm text-stone-700 dark:text-stone-300"
      >
        <summary
          class="cursor-pointer font-sans font-semibold text-stone-700 dark:text-stone-300"
        >
          Other readings of {{ entry.term }} on the same Wiktionary page
        </summary>
        <p class="mt-2 text-xs text-stone-600 dark:text-stone-400">
          These describe other words written the same way, not
          {{ entry.kana }}. They are quoted for context: the parts, layer and
          processes of this word are not taken from them.
        </p>
        <section
          v-for="(other, n) in entry.otherReadings"
          :key="n"
          data-testid="word-other-reading"
          class="mt-3"
        >
          <h3 class="kicker" lang="ja">{{ other.readings.join("・") }}</h3>
          <ul class="mt-1 space-y-2">
            <li
              v-for="(quote, i) in other.quotes"
              :key="i"
              class="border-l-2 border-stone-300 pl-3 font-body-serif leading-relaxed dark:border-stone-600"
            >
              “{{ quote }}”
            </li>
          </ul>
        </section>
      </details>
    </section>

    <!-- What the labels mean -->
    <section
      v-if="hasLabels"
      class="space-y-3"
      aria-labelledby="labels-heading"
    >
      <h2
        id="labels-heading"
        class="text-sm font-sans font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-400"
      >
        What the labels mean
      </h2>
      <dl
        class="grid gap-x-6 gap-y-2 sm:grid-cols-2 text-sm text-stone-600 dark:text-stone-400"
      >
        <div v-if="entry.stratum">
          <dt class="font-semibold text-stone-800 dark:text-stone-200">
            {{ WORD_STRATA[entry.stratum].native }}
            {{ WORD_STRATA[entry.stratum].label }}
          </dt>
          <dd>{{ WORD_STRATA[entry.stratum].description }}</dd>
        </div>
        <div v-for="p in entry.processes" :key="p">
          <dt class="font-semibold text-stone-800 dark:text-stone-200">
            {{ WORD_PROCESSES[p].label }}
          </dt>
          <dd>{{ WORD_PROCESSES[p].description }}</dd>
        </div>
      </dl>
    </section>
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import HintList from "./HintList.vue";
import { formatLongDate } from "../utils/date";
import { PITCH_TYPES, moraeOf, pitchContour, pitchType } from "../utils/pitch";
import { kanjiPath, partPath } from "../utils/seo";
import { sentencePieces } from "../utils/sentence";
import { STRATUM_BADGE } from "../utils/stratum";
import {
  FREQUENCY_GROUPS,
  WORD_PROCESSES,
  WORD_STRATA,
  frequencyOf,
  isHedged,
} from "~~/shared/word-labels";
import {
  SOURCES,
  tatoebaSentenceUrl,
  wiktionaryPageUrl,
} from "~~/shared/sources";
import { distinctKanji } from "~~/shared/japanese";
import type { WordEntry } from "~~/types/index";

const props = defineProps<{ entry: WordEntry }>();

/** What a section says when its source has nothing for this word. */
const NO_DATA = "We don't have the data for this section.";

// Two ways to practise on a page. Neither is kept: they live in this page's
// state and reset with the next word, so nothing about a reader is stored.
const covered = ref(false);
const showReadings = ref(true);
watch(
  () => props.entry.date,
  () => {
    covered.value = false;
    showReadings.value = true;
  },
);
const hasFurigana = computed(() =>
  (props.entry.examples ?? []).some((ex) => ex.furigana?.length),
);

/** The distinct kanji of the term (the same range the kanji pages cover). */
const kanjiChars = computed(() => distinctKanji(props.entry.term));

const common = computed(() => frequencyOf(props.entry.priority) === "common");

/** The pitch accent(s) of the word, laid over its own kana. */
const pitches = computed(() => {
  const morae = moraeOf(props.entry.kana);
  return (props.entry.pitch ?? []).map((accent) => {
    const type = pitchType(morae.length, accent);
    return {
      accent,
      morae,
      contour: pitchContour(morae.length, accent),
      hint: PITCH_TYPES[type].hint,
      description:
        accent === 0
          ? PITCH_TYPES[type].label
          : `${PITCH_TYPES[type].label}: falls after mora ${accent}`,
    };
  });
});

/** What each source gave, where they disagree (an entry's `pitchDisagreement`). */
const disagreement = computed(() => {
  const d = props.entry.pitchDisagreement;
  if (!d) return null;
  const count = moraeOf(props.entry.kana).length;
  const say = (accents: number[]) =>
    accents
      .map((a) =>
        a === 0
          ? PITCH_TYPES[pitchType(count, a)].label
          : `falls after mora ${a} (${PITCH_TYPES[pitchType(count, a)].label})`,
      )
      .join("; ");
  return [
    { source: SOURCES.kanjium.name, text: say(d.kanjium) },
    { source: SOURCES.unidic.name, text: say(d.unidic) },
  ];
});

/** JMdict's register, field and dialect tags for the word, as badges. */
const notes = computed(() => {
  const { register = [], field = [], dialect = [] } = props.entry;
  return [
    ...register.map((tag) => ({
      kind: "register",
      tag,
      title: "How JMdict says the word is used (register)",
    })),
    ...field.map((tag) => ({
      kind: "field",
      tag,
      title: "The field JMdict puts the word in",
    })),
    ...dialect.map((tag) => ({
      kind: "dialect",
      tag,
      title: "The dialect JMdict marks the word with",
    })),
  ];
});

/** Whether the word has a stratum or processes, so the labels section and its jump link show. */
const hasLabels = computed(
  () => !!props.entry.stratum || props.entry.processes.length > 0,
);

const fromKanjidic = computed(() =>
  props.entry.morphemes.some((m) => m.glossSource === "kanjidic2"),
);

const hedged = computed(() =>
  props.entry.sources.some((s) => isHedged(s.quote)),
);

// A hedged line that proposes a `A + B` split. With no morphemes, that split
// failed the "spells the word" test, so the empty state can say why.
const hedgedSplit = computed(() =>
  props.entry.sources.some((s) => isHedged(s.quote) && s.quote.includes(" + ")),
);

const wiktionaryUrl = computed(() => wiktionaryPageUrl(props.entry.term));
</script>
