<template>
  <DocsBook slug="core-theme">
    <template #lede>
      NipponDaily is a web app about the {{ JLPT_RANGE }} words of the JLPT,
      made to browse a little each day. Every word comes with what its sources
      say: its reading, meaning, pitch accent, example sentences and kanji and,
      where a dictionary records how it was built, its morphemes, its layer of
      the vocabulary, the processes that shaped it and the Wiktionary lines that
      back every claim. Each term is defined in
      <NuxtLink to="/docs/reading">Reading a word page</NuxtLink>. The front
      page opens one word of the day; the rest is there to explore.
    </template>

    <h2>What the app is</h2>
    <p>
      NipponDaily is one person's study app, shared as source code. There is no
      service to join: whoever wants it runs a copy, and that copy is theirs
      (<NuxtLink to="/docs/development">Development</NuxtLink>). In these docs
      “you” and “the reader” are whoever has the app open, and “the owner” is
      the one person who runs that copy.
    </p>
    <p>
      The layers are <JaText :text="strataText" />; the processes are
      compounding, rendaku, clipping, ateji and the like. Reading
      <em>across</em> the words, by counting and grouping what the entries
      already say, shows the patterns in the language itself.
    </p>

    <h3>Automation and citation</h3>
    <p>
      The app is meant to be checked, not trusted: a wrong reading, meaning or
      origin is a bug. <strong>Automation:</strong>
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
      list word is planned, one a day, in the order
      <NuxtLink to="/docs/words#word-pool">Daily words</NuxtLink> gives. What an
      entry shows depends on what the sources hold: an origin only where the
      pinned dump has an Etymology section for the word's reading, a pitch
      accent only where the accent list and a second dictionary agree, and so
      on. The sections the sources have nothing for are named together in one
      line, <em>we don't have the data for these sections</em>, instead of
      guessing or disappearing.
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
    <div
      v-if="coverageRows.length"
      class="table-wrap charm charm--tile charm--scroll"
    >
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
            <td>
              {{ formatCount(row.count) }} of {{ formatCount(row.words) }} ({{
                row.percent
              }})
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2>How it is browsed and how it looks</h2>
    <p>
      The theme is the data: the words and what is known about them. A reader
      who wants more than today's word explores the data itself, by searching
      and filtering the words, by the patterns across them, by their parts and
      by their kanji (<NuxtLink to="/docs/features">Core features</NuxtLink>).
      Two things still follow the date in Japan: which word the front page
      shows, and the season the site is dressed in.
    </p>

    <DocDiagram
      label="The date in Japan sets the front page's word and the site's look; neither needs the reader to have visited before"
      :nodes="clocks.nodes"
      :edges="clocks.edges"
      :groups="clocks.groups"
    />

    <h3>The look: the {{ countWord(SEASON_IDS.length) }} seasons</h3>
    <p>
      The look of the site follows the date in Japan: {{ seasonsText }}. It
      repeats every year, so it never runs out. See
      <NuxtLink to="/docs/seasons">Seasons</NuxtLink>.
    </p>

    <h3>The front page: a word of the day</h3>
    <p>
      The front page shows one word, and which word depends only on the date
      (and on the level in the address, if a reader picks one), so the page is
      complete on every visit. It is a way in, not the whole app: a reader may
      open it daily, or never, and go straight to Explore, or to a search box
      under the word that only asks Explore for its answer. A word's own page is
      at <code>/words/&lt;date&gt;</code>, its permanent link; nothing in the
      app lists, steps through or shows dates. Once the last word written has
      had its day, the words come round again from the first, and the front page
      says so.
    </p>
    <p>
      The front page also maps the sections of the site, each with a one-line
      summary, under a “Find your way around” heading. The map leaves out the
      docs, which have their own part further down the page.
    </p>

    <h2>Principles</h2>
    <p>
      Every new feature is checked against these principles. They are grouped by
      what they protect; each group says it once and the chapter that owns the
      detail carries the rest.
    </p>

    <div data-testid="principles">
      <h3>Features</h3>
      <ul>
        <li>
          <strong>Fits whenever a reader comes.</strong> Daily is ideal but
          never required. Every page stands alone, nothing assumes yesterday was
          read, and the front page always shows a word (a level a reader picks
          is the one exception: it shows a word only once that level has an open
          word).
        </li>
        <li>
          <strong>The page is never empty.</strong> The front page always has a
          word to show (see
          <NuxtLink to="/docs/words#when-a-day-opens">When a day opens</NuxtLink
          >).
        </li>
        <li>
          <strong>Only what has arrived.</strong> A word is shown only once its
          day has come.
        </li>
        <li>
          <strong>Words, not grammar.</strong> A feature is added only where a
          source can back what it says.
        </li>
      </ul>

      <h3>Visual</h3>
      <ul>
        <li>
          <strong>The words are the theme.</strong> The look follows the date in
          Japan and dresses the site; it never covers, replaces or competes with
          the words (<NuxtLink to="/docs/seasons">Seasons</NuxtLink>,
          <NuxtLink to="/docs/color-palette">Colour and shape</NuxtLink>).
        </li>
        <li>
          <strong>Motion is a flourish, never content.</strong> Falling petals,
          the glow that follows the music and a swinging charm are decoration:
          gentle, never flashing, never needed to read or act, and off for
          readers who ask for less motion.
        </li>
      </ul>

      <h3>Device compatibility</h3>
      <ul>
        <li>
          <strong>Fits every device.</strong> The app is built to fit every
          device, from a narrow phone to a wide desktop screen. Pages are laid
          out mobile-first and flow to the width they are given, wide figures
          and tables scroll inside their own box instead of widening the page,
          and nothing important hides behind hover, so touch, keyboard and
          screen-reader readers get the same pages.
        </li>
      </ul>

      <h3>Data</h3>
      <ul>
        <li>
          <strong>The vocabulary is the JLPT lists, on purpose.</strong> No word
          comes from anywhere else.
        </li>
        <li>
          <strong>An entry shows what its sources hold.</strong> A section a
          source has nothing for is named as having no data, not guessed and not
          hidden.
        </li>
        <li>
          <strong>Generated, never hand-edited.</strong> The data is built by
          scripts from the pinned sources and kept committed beside the code
          (<NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink>).
        </li>
      </ul>

      <h3>Accuracy of the data</h3>
      <ul>
        <li>
          <strong>A wrong reading, meaning or origin is a bug.</strong> It is
          fixed at its source or parser and regenerated, and tests verify what
          the scripts build.
        </li>
        <li>
          <strong>AI never supplies word data.</strong> It must never supply a
          reading, meaning, level, layer, morpheme split or etymology; a fix of
          that kind goes to a person (<NuxtLink to="/docs/data-integrity#ai"
            >Data integrity</NuxtLink
          >).
        </li>
      </ul>

      <h3>Citation of the data</h3>
      <ul>
        <li>
          <strong>Cite what you show.</strong> Every claim about a word names
          where it came from, and a page that shows a source's data shows that
          source's credit line.
        </li>
        <li>
          <strong>Derive, don't claim.</strong> Data pages and labels read what
          the entries already say. They add no new fact about a word.
        </li>
      </ul>

      <h3>Privacy</h3>
      <ul>
        <li>
          <strong>No reader data.</strong> No accounts, and no progress or
          streak but the owner's own. Nothing about a reader is stored by the
          app: only a colour mode, a season pick and a music volume stay, in the
          reader's own browser. The server sees a request only to answer it (a
          page, a day, a search) and records nothing of it; the rate limiter's
          count per address is kept in memory and written nowhere (<NuxtLink
            to="/docs/api"
            >API</NuxtLink
          >). Without the reviews below, a page is the same whoever opens it.
        </li>
        <li>
          <strong>One exception, the owner's own.</strong> The person who runs a
          copy can keep their own word reviews and flashcard answers in a
          database of theirs, and see their progress and their streak (<NuxtLink
            to="/docs/learning#reviews"
            >Reviews</NuxtLink
          >). It is off unless they set it up, answers only them, and holds
          nothing about anyone else.
        </li>
        <li>
          <strong>Nothing leaves the app.</strong> Everything the app offers is
          read in the app. It exports nothing (no download, no file for another
          tool), sends nothing about a reader to anyone (no analytics, no
          sign-in, no form that collects anything; the search box only asks the
          app for its answer), loads no third-party script, font or embed, and
          keeps the data it shows committed beside the code. The server keeps
          nothing outside its own process, the owner's reviews aside. A link to
          a source is a citation the reader may follow, not something the app
          sends. A page that other sites preview is still served by the app, and
          no one is told who read it.
        </li>
      </ul>
    </div>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import DocDiagram from "../../components/DocDiagram.vue";
import { computed } from "vue";
import { useCatalogue } from "../../composables/useCatalogue";
import type { DiagramSpec } from "../../utils/diagram";
import { percentText } from "~~/shared/catalogue";
import { formatCount, andList, countWord } from "~~/shared/count";
import { JLPT_RANGE } from "~~/shared/jlpt";
import { SEASON_IDS, seasonsText as seasonsTextOf } from "~~/shared/seasons";
import { WORD_STRATA } from "~~/shared/word-labels";
import JaText from "../../components/JaText.vue";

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
      label: "Same page on\nevery visit",
      col: 2,
      row: 1.9,
      kind: "check",
    },
  ],
  edges: [
    { from: "date", to: "season", out: "t", into: "l" },
    { from: "season", to: "look" },
    { from: "date", to: "word", out: "b", into: "l" },
    { from: "word", to: "page" },
  ],
  groups: [
    { label: "The look", ids: ["season", "look"] },
    { label: "Front page", ids: ["word", "page"] },
  ],
};
</script>
