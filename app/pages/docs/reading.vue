<template>
  <DocsBook slug="reading">
    <template #lede>
      A guide for learners to the terms a word page uses, from the JLPT level at
      the top to the “no data” notice at the bottom. Each explanation is the
      same text the page itself shows. How to learn with the app, including the
      flashcards, is in
      <NuxtLink to="/docs/learning">Learning</NuxtLink>.
    </template>

    <h2 id="level">The JLPT level</h2>
    <p>{{ JLPT_NOTE }}</p>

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

    <h2 id="common">How common a word is</h2>
    <dl class="term-list">
      <template v-for="(f, key) in FREQUENCY_GROUPS" :key="key">
        <dt>{{ f.label }}</dt>
        <dd>{{ f.description }}</dd>
      </template>
    </dl>

    <h2 id="not-settled">{{ HEDGED.label }}</h2>
    <p>{{ HEDGED.description }}</p>

    <h2 id="kanji">Kanji readings</h2>
    <dl class="term-list">
      <template v-for="(t, key) in KANJI_TERMS" :key="key">
        <dt>{{ t.label }}</dt>
        <dd><JaText :text="t.description" /></dd>
      </template>
    </dl>
    <p>
      The <em>Taken apart</em> row splits a word into the parts its cited origin
      names. Where that origin gives no split, the row may show the word's kanji
      instead. Each comes with its okurigana (the kana written after it) and
      what the kanji dictionary says about it. A split into kanji does not show
      how the word was formed.
    </p>

    <h2 id="pitch">Pitch accent</h2>
    <p>
      Each pattern is named by where the pitch drops. How to read the diagram,
      and what a mora (beat) is, are explained in
      <NuxtLink to="/docs/learning#pitch">Learning</NuxtLink>.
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
      sources have nothing for a word, its page says so rather than guess. One
      line names every section that is missing, and “Why not” under it gives the
      reasons. It is not a bug, and the gap is filled only if a source fills it.
      See
      <NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink> for how the
      sources are checked.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import JaText from "../../components/JaText.vue";
import { JLPT_NOTE } from "~~/shared/jlpt";
import {
  FREQUENCY_GROUPS,
  HEDGED,
  KANJI_TERMS,
  STRATUM_UNSTATED,
  WORD_PROCESSES,
  WORD_STRATA,
} from "~~/shared/word-labels";
import { PITCH_TYPES } from "../../utils/pitch";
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
