<template>
  <DocsBook slug="reading">
    <template #lede>
      A guide for learners to the terms a word page uses, from the JLPT level at
      the top to the “no data” notice at the bottom. Each explanation is the
      same text the page itself shows.
    </template>

    <h2 id="level">The JLPT level</h2>
    <p>{{ JLPT_NOTE }}</p>

    <h2 id="lap">The word of the day, and laps</h2>
    <p>
      The front page shows one word a day, the same for everyone. When every
      word has had its day, the front page starts again from the first word: a
      new <em>lap</em> (<span lang="ja">周</span>). The kicker over the word
      says which lap it is on and when the word first opened. A word's own page
      always stays at the day it first opened.
    </p>

    <h2 id="layers">Layers of the vocabulary</h2>
    <p>
      Japanese words fall into layers by where they come from. A word page names
      a word's layer only where a source settles it.
    </p>
    <dl class="term-list">
      <template v-for="(s, key) in WORD_STRATA" :key="key">
        <dt>
          <span lang="ja">{{ s.native }}</span> {{ s.label }}
        </dt>
        <dd><JaText :text="s.description" /></dd>
      </template>
      <dt>{{ STRATUM_UNSTATED.label }}</dt>
      <dd>{{ STRATUM_UNSTATED.description }}</dd>
    </dl>

    <h2 id="processes">How a word was formed</h2>
    <p>
      The processes that shaped a word, as its cited origin describes them. A
      word can show several.
    </p>
    <dl class="term-list">
      <template v-for="(p, key) in WORD_PROCESSES" :key="key">
        <dt>{{ p.label }}</dt>
        <dd>{{ p.description }}</dd>
      </template>
    </dl>

    <h2 id="kanji">Kanji readings</h2>
    <dl class="term-list">
      <template v-for="(t, key) in KANJI_TERMS" :key="key">
        <dt>{{ t.label }}</dt>
        <dd><JaText :text="t.description" /></dd>
      </template>
    </dl>
    <p>
      The <em>Taken apart</em> row splits a word into the parts its cited origin
      names. Where Wiktionary gives no split, the row shows the word's kanji
      instead, each with its okurigana and what the kanji dictionary says of it:
      those are the kanji, not a split of the word by its origin.
    </p>

    <h2 id="pitch">Pitch accent</h2>
    <p><JaText :text="MORA_NOTE" /></p>
    <p>
      In the diagram, a line over a kana means the voice is high there and ↓
      marks where it drops. The pattern has a name by where the drop falls:
    </p>
    <dl class="term-list">
      <template v-for="(p, key) in PITCH_TYPES" :key="key">
        <dt>{{ p.label }}</dt>
        <dd>{{ p.hint }}</dd>
      </template>
    </dl>

    <h2 id="no-data">“We don't have the data for this section”</h2>
    <p>
      Every reading, meaning and origin comes from a cited source. Where the
      sources have nothing for a word, the section says so rather than guess,
      and a line under it names what is missing. It is not a bug, and the gap is
      filled only if a source fills it. See
      <NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink> for how the
      sources are checked.
    </p>

    <h2 id="practice">Practising on a page</h2>
    <p>
      The “Test yourself” row on a word page is described under Practise Without
      Keeping Anything in <NuxtLink to="/docs/features">Features</NuxtLink>, and
      nothing is saved.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import JaText from "../../components/JaText.vue";
import { JLPT_NOTE } from "~~/shared/jlpt";
import {
  KANJI_TERMS,
  STRATUM_UNSTATED,
  WORD_PROCESSES,
  WORD_STRATA,
} from "~~/shared/word-labels";
import { MORA_NOTE, PITCH_TYPES } from "../../utils/pitch";
</script>

<style scoped>
.term-list {
  display: grid;
  gap: 0.25rem 1.5rem;
  margin: 1rem 0 1.5rem;
}
.term-list dt {
  font-weight: 600;
}
.term-list dd {
  margin: 0 0 0.75rem;
}
@media (min-width: 640px) {
  .term-list {
    grid-template-columns: max-content 1fr;
  }
  .term-list dd {
    margin: 0;
  }
}
</style>
