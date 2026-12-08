<template>
  <DocsBook slug="core-theme">
    <template #lede>
      NipponDaily is a web app of linguistic data on the JLPT
      {{ JLPT_RANGE }} words, made to browse a little each day. Every word comes
      with what its sources say: its reading, meaning, pitch accent, example
      sentences and kanji and, where a dictionary records how it was built, its
      morphemes, its layer of the vocabulary, the processes that shaped it and
      the Wiktionary lines that back every claim. The front page opens one word
      of the day; the rest is there to explore.
    </template>

    <h2>What the app is</h2>
    <p>
      The layers are {{ strataText }}; the processes are compounding, rendaku,
      clipping, ateji and the like. Reading <em>across</em> the words, by
      counting and grouping what the entries already say, shows the patterns in
      the language itself.
    </p>
    <p>
      A wrong reading, meaning or origin is a bug, so every claim comes from a
      cited source and none is written from memory.
    </p>

    <h3>Automation and citation</h3>
    <p>
      The app is meant to be checked, not trusted. <strong>Automation:</strong>
      every reading, meaning and origin is built by scripts from the sources and
      verified by tests, so none depends on what a person remembers.
      <strong>Source citation:</strong> every claim about a word names where it
      came from (only the one-line headline is written by hand, and it is a
      hook, not a claim), so a reader can follow the link and check it, and
      where a source cannot back a claim the app says it has no data rather than
      guess. It was made by someone still learning Japanese, which is why it
      works this way.
    </p>

    <h3>The vocabulary is the JLPT lists, on purpose</h3>
    <p>
      Every word comes from the community JLPT {{ JLPT_RANGE }} lists, and from
      nowhere else. The lists are a trusted, widely used starting point, and the
      app keeps to them rather than widen the pool to find more words. Every
      list word is planned, one a day: first the words chosen for their origin,
      then the rest, easiest list first, and last the words that share a
      spelling with an earlier one (後 あと, then 後 ご), easiest list first
      again. What an entry shows depends on what the sources hold: an origin
      only where the pinned dump has an Etymology section for the word's
      reading, a pitch accent only where the accent list and a second dictionary
      agree, and so on. A section the sources have nothing for says
      <em>we don't have the data for this section</em> instead of guessing or
      disappearing.
    </p>
    <p>
      The app is about words, not grammar, and stays that way. None of its
      sources gives a citable, checkable list of grammar points with what each
      one means, and a grammar note written from memory or by a model would be a
      claim with no source behind it, which the app never makes. A grammar
      section would need such a source first.
    </p>

    <h3>What every word has, and what only some do</h3>
    <p>
      Every word has a reading, a meaning and a JLPT level. Everything else
      appears only where a source holds it, so each part of an entry reaches a
      different share of the words. The app began as an etymology app and the
      vocabulary grew past what the etymology sources cover, which is why it
      leads with the first group and treats the origin as a depth, not a
      promise. The counts are those of the words that have opened, read from the
      API.
    </p>
    <div v-if="coverageRows.length" class="table-wrap">
      <table data-testid="coverage-table">
        <thead>
          <tr>
            <th>Part of an entry</th>
            <th>Where it comes from</th>
            <th>Words that have it</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in coverageRows" :key="row.part">
            <td>{{ row.part }}</td>
            <td>{{ row.source }}</td>
            <td>{{ row.count }} of {{ row.words }} ({{ row.percent }})</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2>How it is browsed and how it looks</h2>
    <p>
      The theme is the data: the words and what is known about them. There is no
      calendar and no page of dates to page through. A reader who wants more
      than today's word explores the data itself, by searching and filtering the
      words, by the patterns across them, by their parts and by their kanji
      (<NuxtLink to="/docs/features">Core features</NuxtLink>). Two things still
      follow the date in Japan: which word the front page shows, and the season
      the site is dressed in.
    </p>

    <DocDiagram
      label="The date in Japan sets the front page's word and the site's look; neither needs the reader to have visited before"
      :nodes="clocks.nodes"
      :edges="clocks.edges"
      :groups="clocks.groups"
    />

    <h3>The look: the {{ countWord(SEASON_IDS.length) }} seasons</h3>
    <p>
      The look of the site follows the Japanese calendar: {{ seasonsText }}. It
      repeats every year, so it never runs out. See
      <NuxtLink to="/docs/seasons">Seasons</NuxtLink>.
    </p>

    <h3>The front page: a word of the day</h3>
    <p>
      The front page shows one word, and which word depends only on the date
      (and on the level in the address, if a reader picks one), so any reader
      gets the same complete page. It is a way in, not the whole app: a reader
      may open it daily, or never, and go straight to Explore, or to a search
      box under the word that only asks Explore for its answer. A word's own
      page is at <code>/words/&lt;date&gt;</code>, the day it first opened; that
      address is its permanent link, and nothing in the app lists or steps
      through dates.
    </p>
    <p>
      The words are finite, so when they run out the front page goes round
      again: a <em>lap</em> (周) starts from the first word, the day after the
      last one, and says which lap it is on. Only the front page repeats words;
      every other page stays on the first lap, where each word has its own day,
      and each entry says when it was first opened. The loop is intended, not a
      stopgap: the app never reaches for words outside the lists to avoid a
      repeat.
    </p>
    <p>
      The front page also maps the sections of the site, each with a one-line
      summary, under a “Find your way around” heading. The map leaves out the
      docs, which have their own part further down the page.
    </p>

    <h2>Principles</h2>
    <p>Every new feature is checked against these seven.</p>
    <ol>
      <li>
        <strong>No reader data.</strong> No accounts, no progress, no streaks.
        Nothing about a reader is stored by the app: only a colour mode, a
        season pick and a music volume stay, in the reader's own browser. The
        server sees a request only to answer it (a page, a day, a search) and
        records nothing of it; the rate limiter's count per address is kept in
        memory for one window of {{ RATE_LIMIT.windowMs / 1000 }} seconds,
        dropped at the first sweep after the window ends, and is written
        nowhere. The site is the same for everyone.
      </li>
      <li>
        <strong>Fits whenever a reader comes.</strong> Daily is ideal but never
        required. Every page stands alone, nothing assumes yesterday was read,
        and the front page always shows a word (a level a reader picks is the
        one exception: it shows a word only once that level has an open word).
      </li>
      <li>
        <strong>The page is never empty.</strong> The word list is finite, so
        the app starts another lap from the first word rather than run out.
      </li>
      <li>
        <strong>Derive, don't claim.</strong> Data pages and labels read what
        the entries already say. They add no new fact about a word.
      </li>
      <li>
        <strong>Only what has arrived.</strong> A word is shown only once its
        day has come.
      </li>
      <li>
        <strong>Fits every device.</strong> The app is built to fit every
        device, from a narrow phone to a wide desktop screen. Pages are laid out
        mobile-first and flow to the width they are given, wide figures and
        tables scroll inside their own box instead of widening the page, and
        nothing important hides behind hover, so touch, keyboard and
        screen-reader readers get the same pages.
      </li>
      <li>
        <strong>Nothing leaves the app.</strong> Everything the app offers is
        read in the app. It exports nothing (no download, no file for another
        tool), sends nothing about a reader to anyone (no analytics, no sign-in,
        no form that collects anything; the search box only asks the app for its
        answer), loads no third-party script, font or embed, and keeps the data
        it shows committed beside the code. The server keeps nothing outside its
        own process. A link to a source is a citation the reader may follow, not
        something the app sends. A page that other sites preview is still served
        by the app, and no one is told who read it.
      </li>
    </ol>

    <aside class="note">
      <span class="note-title">The rule for AI</span>
      <p>
        AI may pick words, draft headlines and write code. It must never supply
        a reading, meaning, level, layer, morpheme split or etymology. See
        <NuxtLink to="/docs/data-integrity#ai">Data integrity</NuxtLink>.
      </p>
    </aside>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import DocDiagram from "../../components/DocDiagram.vue";
import { computed } from "vue";
import { useCatalogue } from "../../composables/useCatalogue";
import type { DiagramSpec } from "../../utils/diagram";
import { percentText } from "~~/shared/catalogue";
import { andList, countWord } from "~~/shared/count";
import { RATE_LIMIT } from "~~/shared/endpoints";
import { JLPT_RANGE } from "~~/shared/jlpt";
import { SEASON_IDS, seasonsText as seasonsTextOf } from "~~/shared/seasons";
import { WORD_STRATA } from "~~/shared/word-labels";

// The counts come from GET /api/catalogue, never typed here. With no answer
// there is no table, rather than a table of invented numbers.
const { catalogue } = useCatalogue();

const coverageRows = computed(() => {
  const c = catalogue.value?.coverage;
  if (!c) return [];
  const rows: [part: string, source: string, count: number][] = [
    [
      "Layer of the vocabulary",
      "The spelling, KANJIDIC2 readings, JMdict's loan source or Wiktionary's text",
      c.layer,
    ],
    ["Pitch accent", "Kanjium's accent list, where UniDic agrees", c.pitch],
    ["Example sentences", "Tatoeba", c.examples],
    ["Processes", "Wiktionary's text or JMdict", c.processes],
    ["Parts (morphemes)", "Wiktionary's text, or KANJIDIC2 for kanji", c.parts],
    ["Quoted origin", "Wiktionary's Etymology section", c.origin],
  ];
  return rows.map(([part, source, count]) => ({
    part,
    source,
    count,
    words: c.words,
    percent: percentText(count, c.words),
  }));
});

const strataText = andList(
  Object.values(WORD_STRATA).map((s) => `${s.native} (${s.label})`),
);
const seasonsText = seasonsTextOf();

const clocks: Required<DiagramSpec> = {
  nodes: [
    { id: "date", label: "Date\n(Japan, JST)", col: 0, row: 1, kind: "actor" },
    {
      id: "season",
      label: "A season",
      sub: "seasonForDate()",
      col: 1,
      row: 0.1,
    },
    {
      id: "look",
      label: "The site's look",
      sub: "data-season",
      col: 2,
      row: 0.1,
      kind: "check",
    },
    {
      id: "word",
      label: "That day's word",
      sub: "entryForDate()",
      col: 1,
      row: 1.9,
    },
    {
      id: "page",
      label: "Same page for\nevery reader",
      col: 2,
      row: 1.9,
      kind: "check",
    },
    {
      id: "newest",
      label: "Next lap (周)",
      sub: "lapEntryForDate()",
      col: 1,
      row: 2.9,
      kind: "ghost",
    },
  ],
  edges: [
    { from: "date", to: "season", out: "t", into: "l" },
    { from: "season", to: "look" },
    { from: "date", to: "word", out: "b", into: "l" },
    { from: "word", to: "page" },
    { from: "newest", to: "page", kind: "dashed", out: "r", into: "b" },
  ],
  groups: [
    { label: "The look", ids: ["season", "look"] },
    { label: "Front page", ids: ["word", "page", "newest"] },
  ],
};
</script>
