<template>
  <article data-testid="word-entry" class="space-y-10">
    <!-- The word: what it is and what it means, then its data at a glance -->
    <header class="space-y-4">
      <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
        <h1
          data-testid="word-term"
          lang="ja"
          class="text-6xl sm:text-7xl term-title leading-none break-all min-w-0"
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
      <p
        data-testid="word-meaning"
        class="text-xl sm:text-2xl text-stone-800 dark:text-stone-200 font-body-serif"
      >
        <JaText :text="entry.meaning" />
      </p>

      <!-- At a glance: each value opens Explore on the words that share it. -->
      <dl
        data-testid="word-badges"
        aria-label="At a glance"
        class="season-box border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 sm:p-5 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 sm:gap-y-3 text-sm"
      >
        <div v-for="row in glance" :key="row.label" class="min-w-0">
          <dt
            class="kicker leading-tight text-stone-600 dark:text-stone-400"
            :data-testid="`glance-${row.id}`"
          >
            {{ row.label }}
          </dt>
          <dd class="flex flex-wrap gap-x-3 sm:mt-0.5 sm:text-base">
            <template v-for="item in row.items" :key="item.text">
              <NuxtLink
                v-if="item.to"
                :to="item.to"
                :data-testid="item.testid"
                :data-kind="item.kind"
                class="tap-row touch:min-w-11 underline decoration-dotted underline-offset-4 text-stone-900 dark:text-stone-100 hover:text-primary-600 dark:hover:text-primary-400"
                ><JaText :text="item.text"
              /></NuxtLink>
              <span
                v-else
                :data-testid="item.testid"
                :data-kind="item.kind"
                class="tap-row text-stone-900 dark:text-stone-100"
                ><JaText :text="item.text"
              /></span>
            </template>
          </dd>
        </div>
      </dl>
      <p
        class="hint flex flex-wrap items-center gap-x-5 text-stone-700 dark:text-stone-300"
      >
        <span
          >Underlined values open Explore on every word that shares them.</span
        >
        <a
          href="#labels-heading"
          data-testid="word-labels-link"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >What the labels mean</a
        >
        <NuxtLink
          :to="learnPath({ level: [entry.level] })"
          data-testid="word-learn-link"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >Practise {{ entry.level }} words with flashcards</NuxtLink
        >
      </p>
      <p
        v-if="kanjiChars.length"
        data-testid="word-kanji"
        class="flex flex-wrap items-center gap-2 text-sm text-stone-700 dark:text-stone-300"
      >
        Written with
        <NuxtLink
          v-for="c in kanjiChars"
          :key="c"
          :to="kanjiPath(c)"
          :aria-label="`${c}: its readings, meanings and every word written with it`"
          class="season-chip season-card inline-flex items-center justify-center tap-target px-2.5 py-0.5 font-serif text-lg text-stone-900 dark:text-white"
          ><span lang="ja">{{ c }}</span></NuxtLink
        >
      </p>
      <p
        v-if="entry.headline"
        data-testid="word-headline"
        class="border-l-2 border-primary-500 pl-4 text-xl sm:text-2xl font-serif italic leading-snug text-stone-800 dark:text-stone-200"
      >
        <JaText :text="withSubscripts(entry.headline, entry)" />
      </p>
    </header>

    <!-- The sections, and what each holds; stays in view below the header. -->
    <JumpNav
      v-if="jumps.length > 1"
      :items="jumps"
      aria-label="Jump to a section"
      testid="word-jump"
    />

    <!-- Pitch accent -->
    <section
      v-if="pitches.length || disagreement"
      class="space-y-3"
      aria-labelledby="pitch-heading"
    >
      <h2 id="pitch-heading" class="section-title below-header">
        Pitch accent
      </h2>
      <p v-if="pitches.length" data-testid="word-pitch-key" class="hint">
        A line over a kana means the voice is high there; ↓ marks where it
        drops.
      </p>
      <ul
        v-if="pitches.length"
        data-testid="word-pitch"
        aria-label="Pitch accent"
        class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xl font-serif text-stone-800 dark:text-stone-200"
      >
        <li
          v-for="p in pitches"
          :key="p.accent"
          class="flex flex-wrap items-center gap-x-3 gap-y-1"
        >
          <span
            role="img"
            :aria-label="p.spoken"
            data-testid="word-pitch-diagram"
            lang="ja"
            class="flex"
          >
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
          <span class="text-xs font-sans text-stone-600 dark:text-stone-400"
            ><JaText :text="p.description"
          /></span>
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
      <details v-if="pitches.length" class="max-w-3xl">
        <summary
          class="cursor-pointer touch:py-3 text-sm text-stone-600 dark:text-stone-400 hover:text-primary-600 dark:hover:text-primary-400"
        >
          How to read the diagram
        </summary>
        <p data-testid="word-pitch-help" class="hint mt-2">
          A kana with no line is low. With no ↓ the pitch stays high to the end
          and does not drop even on a following particle (<span lang="ja"
            >が, は</span
          >).
        </p>
        <p data-testid="word-mora-help" class="hint mt-2">
          <JaText :text="MORA_NOTE" />
        </p>
      </details>
    </section>

    <!-- Taken apart -->
    <section
      v-if="!missing.has('parts')"
      class="space-y-4"
      aria-labelledby="parts-heading"
    >
      <h2 id="parts-heading" class="section-title below-header">Taken apart</h2>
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
              class="season-box season-card min-w-[7rem] px-4 py-3 text-center space-y-1"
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
                  >(from <span lang="ja">{{ m.base }}</span
                  >)</span
                >
              </p>
              <p class="text-sm text-stone-600 dark:text-stone-400">
                <JaText :text="m.meaning" />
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
        Wiktionary doesn't split this word, so each part here is one of its
        kanji, with any kana written after it (the okurigana), and the reading
        and meaning the kanji dictionary KANJIDIC2 gives that character. These
        are the word's kanji, not a split of the word by its origin, and a word
        doesn't always use every sense of its kanji.
      </p>
      <p
        v-else-if="!entry.morphemes.length"
        data-testid="word-no-breakdown"
        class="text-stone-600 dark:text-stone-400 font-body-serif"
      >
        No breakdown is shown for this word:
        <template v-if="hedgedSplit">
          the only split Wiktionary offers is marked as uncertain (see the
          marked line below), and it doesn't spell the word — it describes where
          the sound may come from — so showing it as the word's parts would be a
          guess.
        </template>
        <template v-else>
          Wiktionary's text for it doesn't give a split that spells the word and
          joins to its reading, and any other split would be a guess.
        </template>
      </p>
    </section>

    <!-- In a sentence -->
    <section
      v-if="entry.examples?.length"
      class="space-y-4"
      aria-labelledby="examples-heading"
    >
      <h2 id="examples-heading" class="section-title below-header">
        In a sentence
      </h2>
      <ul data-testid="word-examples" class="space-y-4">
        <li
          v-for="ex in entry.examples"
          :key="ex.id"
          data-testid="word-example"
          class="border-l-2 border-primary-500/50 pl-3 space-y-1"
        >
          <p
            class="text-xl font-serif text-stone-900 dark:text-white [&_rt]:text-[0.6em] [&_rt]:text-stone-700 dark:[&_rt]:text-stone-300"
            :class="ex.furigana ? 'leading-loose' : ''"
            lang="ja"
          >
            <template
              v-for="(piece, i) in sentencePieces(ex.ja, ex.form, ex.furigana)"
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
            data-testid="word-example-en"
            class="text-base text-stone-700 dark:text-stone-300 font-body-serif"
          >
            {{ ex.en }}
          </p>
          <p class="text-xs text-stone-600 dark:text-stone-400">
            <a
              :href="tatoebaSentenceUrl(ex.id)"
              target="_blank"
              rel="noopener noreferrer"
              class="underline hover:text-primary-600 dark:hover:text-primary-400"
              >Tatoeba #{{ ex.id }}</a
            >,
            <a
              :href="tatoebaSentenceUrl(ex.enId)"
              target="_blank"
              rel="noopener noreferrer"
              class="underline hover:text-primary-600 dark:hover:text-primary-400"
              >translation #{{ ex.enId }}</a
            >
          </p>
        </li>
      </ul>
      <p class="text-xs text-stone-600 dark:text-stone-400 max-w-3xl">
        Sentences are from
        <a
          :href="SOURCES.tatoeba.url"
          target="_blank"
          rel="noopener noreferrer"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ SOURCES.tatoeba.name }}</a
        >
        (<a
          :href="SOURCES.tatoeba.licence.url"
          target="_blank"
          rel="noopener noreferrer"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >{{ SOURCES.tatoeba.licence.name }}</a
        >), picked by fixed rules from a dated export and shown unchanged.
        Nobody has reviewed them one by one.
      </p>
    </section>

    <!-- What Wiktionary says -->
    <section
      v-if="entry.sources.length"
      class="space-y-4"
      aria-labelledby="sources-heading"
    >
      <h2 id="sources-heading" class="section-title below-header">
        What Wiktionary says
      </h2>
      <p class="text-sm text-stone-600 dark:text-stone-400 max-w-3xl">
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
      <ul data-testid="word-sources" class="space-y-3 max-w-3xl">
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
          >“<JaText :text="s.quote" />”
        </li>
      </ul>
      <p class="text-xs text-stone-600 dark:text-stone-400">
        Source:
        <a
          :href="wiktionaryUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="underline hover:text-primary-600 dark:hover:text-primary-400"
          >Wiktionary: <span lang="ja">{{ entry.term }}</span> (dump of
          {{ entry.wiktionaryDump }})</a
        >, available under
        <a
          :href="SOURCES.wiktionary.licence.url"
          target="_blank"
          rel="noopener noreferrer"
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
          class="cursor-pointer touch:py-3 font-sans font-semibold text-stone-700 dark:text-stone-300"
        >
          Other readings of <span lang="ja">{{ entry.term }}</span> on the same
          Wiktionary page
        </summary>
        <p class="mt-2 text-xs text-stone-600 dark:text-stone-400">
          These describe other words written the same way, not
          <span lang="ja">{{ entry.kana }}</span
          >. They are quoted for context: the parts, layer and processes of this
          word are not taken from them.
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
              “<JaText :text="quote" />”
            </li>
          </ul>
        </section>
      </details>
    </section>

    <!-- The sections no source fills, named together rather than one by one. -->
    <section
      v-if="missing.size"
      data-testid="word-no-data"
      aria-label="Sections with no data"
      class="border-l-2 border-stone-300 dark:border-stone-700 pl-4 space-y-1 text-sm text-stone-700 dark:text-stone-300"
    >
      <p>
        We don't have the data for
        {{ missing.size === 1 ? "this section" : "these sections" }}:
        <strong class="font-semibold">{{
          [...missing].map((id) => SECTIONS[id].label).join(", ")
        }}</strong
        >.
      </p>
      <details>
        <summary
          class="cursor-pointer touch:py-3 hover:text-primary-600 dark:hover:text-primary-400"
        >
          Why not
        </summary>
        <ul class="mt-1 space-y-2 max-w-3xl">
          <li v-for="id in missing" :key="id" :data-testid="`word-no-${id}`">
            <span class="font-semibold">{{ SECTIONS[id].label }}:</span>
            {{ SECTIONS[id].none }}
          </li>
        </ul>
      </details>
    </section>

    <!-- What the labels mean -->
    <section class="space-y-3" aria-labelledby="labels-heading">
      <h2 id="labels-heading" class="section-title below-header">
        What the labels mean
      </h2>
      <p class="text-sm text-stone-600 dark:text-stone-400">
        Every term a word page uses is explained in
        <NuxtLink
          to="/docs/reading"
          data-testid="word-reading-guide"
          class="tap-row underline hover:text-primary-600 dark:hover:text-primary-400"
          >Reading a word page</NuxtLink
        >.
      </p>
      <dl
        class="grid gap-x-6 gap-y-3 sm:grid-cols-2 text-sm text-stone-700 dark:text-stone-300"
      >
        <div data-testid="word-jlpt-note">
          <dt class="font-semibold text-stone-800 dark:text-stone-200">
            JLPT {{ entry.level }}
          </dt>
          <dd>{{ JLPT_NOTE }}</dd>
        </div>
        <div v-if="entry.pos.length" data-testid="word-pos-tags">
          <dt class="font-semibold text-stone-800 dark:text-stone-200">
            Part of speech, in JMdict's words
          </dt>
          <dd>
            <span
              v-for="(tag, i) in entry.pos"
              :key="tag"
              data-testid="word-pos-tag"
              >{{ i ? "; " : "" }}{{ tag }}</span
            >
          </dd>
        </div>
        <div v-if="entry.stratum">
          <dt class="font-semibold text-stone-800 dark:text-stone-200">
            <span lang="ja">{{ WORD_STRATA[entry.stratum].native }}</span>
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
        <div v-if="common" data-testid="word-common-help">
          <dt class="font-semibold text-stone-800 dark:text-stone-200">
            {{ FREQUENCY_GROUPS.common.label }}
          </dt>
          <dd>{{ FREQUENCY_GROUPS.common.description }}</dd>
        </div>
        <template v-if="notes.length">
          <div v-for="n in notes" :key="n.tag" data-testid="word-note-help">
            <dt class="font-semibold text-stone-800 dark:text-stone-200">
              {{ n.tag }}
            </dt>
            <dd>{{ n.title }}</dd>
          </div>
        </template>
      </dl>
    </section>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import HintList from "./HintList.vue";
import JumpNav from "./JumpNav.vue";
import JaText from "./JaText.vue";
import { JLPT_NOTE } from "~~/shared/jlpt";
import {
  MORA_NOTE,
  PITCH_TYPES,
  fallText,
  pitchMoraeOf,
  pitchContour,
  pitchType,
  spokenPitch,
} from "../utils/pitch";
import { explorePath, kanjiPath, learnPath, partPath } from "../utils/seo";
import { withSubscripts } from "../utils/subscripts";
import { sentencePieces } from "../utils/sentence";
import {
  FREQUENCY_GROUPS,
  POS_GROUPS,
  STRATUM_UNSTATED,
  WORD_PROCESSES,
  WORD_STRATA,
  frequencyOf,
  isHedged,
  posGroupsOf,
} from "~~/shared/word-labels";
import {
  SOURCES,
  tatoebaSentenceUrl,
  wiktionaryPageUrl,
} from "~~/shared/sources";
import { distinctKanji } from "~~/shared/japanese";
import type { WordEntry } from "~~/types/index";

const props = defineProps<{ entry: WordEntry }>();

/** The sections a source may have nothing for: each one's heading, and why it
 *  can be missing. */
const SECTIONS = {
  pitch: {
    label: "Pitch accent",
    none: "Our pitch sources don't give this word an accent that more than one of them backs, so we show none rather than guess.",
  },
  parts: {
    label: "Taken apart",
    none: "Wiktionary doesn't say where this word comes from, so we don't split it: a split with no source behind it would be a guess.",
  },
  examples: {
    label: "In a sentence",
    none: "Tatoeba has no sentence for this word that we could use. We take sentences from one dated Tatoeba export, and only ones with an English translation that pass our checks.",
  },
  sources: {
    label: "What Wiktionary says",
    none: "We read one dated copy of Wiktionary, and it has no Etymology section for this reading, so it doesn't say where the word comes from and neither do we.",
  },
} as const;

/** The distinct kanji of the term (the same range the kanji pages cover). */
const kanjiChars = computed(() => distinctKanji(props.entry.term));

const common = computed(() => frequencyOf(props.entry.priority) === "common");

/** The pitch accent(s) of the word, laid over its own kana. */
const pitches = computed(() => {
  const morae = pitchMoraeOf(props.entry.kana);
  return (props.entry.pitch ?? []).map((accent) => {
    const type = pitchType(morae.length, accent);
    return {
      accent,
      type,
      morae,
      contour: pitchContour(morae.length, accent),
      hint: PITCH_TYPES[type].hint,
      description:
        accent === 0
          ? PITCH_TYPES[type].label
          : `${PITCH_TYPES[type].label}: ${fallText(morae, accent)}`,
      spoken: spokenPitch(morae, pitchContour(morae.length, accent), accent),
    };
  });
});

/** What each source gave, where they disagree (an entry's `pitchDisagreement`). */
const disagreement = computed(() => {
  const d = props.entry.pitchDisagreement;
  if (!d) return null;
  const morae = pitchMoraeOf(props.entry.kana);
  const count = morae.length;
  const say = (accents: number[]) =>
    accents
      .map((a) =>
        a === 0
          ? PITCH_TYPES[pitchType(count, a)].label
          : `${fallText(morae, a)} (${PITCH_TYPES[pitchType(count, a)].label})`,
      )
      .join("; ");
  return [
    { source: SOURCES.kanjium.name, text: say(d.kanjium) },
    { source: SOURCES.unidic.name, text: say(d.unidic) },
  ];
});

/** The sections this word has nothing for, in reading order. They are named in
 *  one line, so a reader is always told. */
const missing = computed(() => {
  const e = props.entry;
  const none: Record<keyof typeof SECTIONS, boolean> = {
    pitch: !pitches.value.length && !disagreement.value,
    // With an origin but no split, the section itself says why.
    parts: !e.morphemes.length && !e.sources.length,
    examples: !e.examples?.length,
    sources: !e.sources.length,
  };
  return new Set(
    (Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]).filter(
      (id) => none[id],
    ),
  );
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

interface GlanceItem {
  text: string;
  to?: string;
  testid?: string;
  /** For a JMdict note: register, field or dialect. */
  kind?: string;
}

/** The entry's facts in one place, each read from the entry as it stands and
 *  linked to Explore's words that share it. Nothing here is new about the word. */
const glance = computed(() => {
  const e = props.entry;
  const rows: { id: string; label: string; items: GlanceItem[] }[] = [
    {
      id: "level",
      label: "JLPT level",
      items: [
        { text: `JLPT ${e.level}`, to: explorePath({ level: [e.level] }) },
      ],
    },
    {
      id: "pos",
      label: "Part of speech",
      items: posGroupsOf(e.pos).map((g) => ({
        text: POS_GROUPS[g].label,
        to: g === "unstated" ? undefined : explorePath({ pos: [g] }),
        testid: "word-pos",
      })),
    },
    {
      id: "layer",
      label: "Layer",
      items: e.stratum
        ? [
            {
              text: `${WORD_STRATA[e.stratum].native} · ${WORD_STRATA[e.stratum].label}`,
              to: explorePath({ stratum: [e.stratum] }),
            },
          ]
        : [{ text: STRATUM_UNSTATED.label }],
    },
  ];
  if (e.processes.length)
    rows.push({
      id: "process",
      label: "How it was formed",
      items: e.processes.map((p) => ({
        text: WORD_PROCESSES[p].label,
        to: explorePath({ process: [p] }),
      })),
    });
  rows.push({
    id: "pitch",
    label: "Pitch accent",
    items: pitches.value.length
      ? [...new Set(pitches.value.map((p) => p.type))].map((type) => ({
          text: PITCH_TYPES[type].label,
          to: explorePath({ pitch: [type] }),
        }))
      : [{ text: "We don't have the data" }],
  });
  if (common.value)
    rows.push({
      id: "frequency",
      label: "How common",
      items: [
        {
          text: FREQUENCY_GROUPS.common.label,
          to: explorePath({ frequency: ["common"] }),
          testid: "word-common",
        },
      ],
    });
  if (notes.value.length)
    rows.push({
      id: "usage",
      label: "Usage, per JMdict",
      items: notes.value.map((n) => ({
        text: n.tag,
        testid: "word-note",
        kind: n.kind,
      })),
    });
  return rows;
});

/** The sections that have something in them, in reading order, each with what
 *  it holds for this word, so a reader sees the shape of the entry before
 *  scrolling. Counts are of the entry's own data. */
const jumps = computed(() => {
  const e = props.entry;
  const n = (count: number, one: string, many: string) =>
    count ? `${count} ${count === 1 ? one : many}` : "none";
  const list: {
    href: string;
    label: string;
    count?: string;
    empty: boolean;
  }[] = [
    {
      href: "#pitch-heading",
      label: SECTIONS.pitch.label,
      count: n(pitches.value.length, "accent", "accents"),
      empty: !pitches.value.length,
    },
    {
      href: "#parts-heading",
      label: SECTIONS.parts.label,
      count: n(e.morphemes.length, "part", "parts"),
      empty: !e.morphemes.length,
    },
    {
      href: "#examples-heading",
      label: SECTIONS.examples.label,
      count: n(e.examples?.length ?? 0, "sentence", "sentences"),
      empty: !e.examples?.length,
    },
    {
      href: "#sources-heading",
      label: SECTIONS.sources.label,
      count: n(e.sources.length, "line", "lines"),
      empty: !e.sources.length,
    },
  ];
  // A section with nothing in it is named with the others that have nothing,
  // and is not offered as a link.
  return list.filter((j) => !j.empty);
});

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
