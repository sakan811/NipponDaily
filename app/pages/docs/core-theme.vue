<template>
  <DocsBook slug="core-theme">
    <template #lede>
      NipponDaily is a personal JLPT study app: a word a day, flashcards,
      spaced-repetition reviews and your progress through the
      {{ JLPT_RANGE }} words, with the sources behind every word. Study a little
      each day, or as much as you like.
    </template>

    <h2>What the app is</h2>
    <p>
      The app helps you learn the words of the JLPT and keep them. The front
      page opens one word of the day. Flashcards let you practise the words, the
      kanji and the kana. Reviews bring each one back before you would forget
      it. Your progress shows how much you know at each level (<NuxtLink
        to="/docs/learning"
        >Learning</NuxtLink
      >).
    </p>
    <p>
      Every word comes with what its sources say: its reading, meaning, pitch
      accent, example sentences and kanji. Where a source records how the word
      was built, the page shows that too:
    </p>
    <ul>
      <li>its morphemes (the meaningful parts it is made of)</li>
      <li>
        its layer of the vocabulary, which is where it comes from (<JaText
          :text="strataText"
        />)
      </li>
      <li>the processes that shaped it, such as compounding or clipping</li>
      <li>the Wiktionary lines quoted for the word</li>
    </ul>
    <p>
      Seeing how a word is built, and what it shares with others, makes it
      easier to remember. Each term is defined in
      <NuxtLink to="/docs/reading">Reading a word page</NuxtLink>.
    </p>

    <h3>Automation and citation</h3>
    <p>
      The app is meant to be checked, not trusted: a wrong reading, meaning or
      origin is a bug. <strong>Automation:</strong>
      every reading, meaning and origin is built by scripts from the sources and
      verified by tests, so none depends on what a person remembers.
      <strong>Source citation:</strong> every claim about a word names where it
      came from, so you can follow the link and check it. Only the one-line
      headline is written by hand, to catch your interest, not to claim
      anything. Where no source backs a claim, the app says it has no data
      rather than guess. A learner cannot be expected to spot a wrong reading,
      which is why the app works this way.
    </p>

    <h3>The vocabulary is the JLPT lists, on purpose</h3>
    <p>
      Every word comes from the community JLPT {{ JLPT_RANGE }} lists, and from
      nowhere else. The lists are a trusted, widely used starting point, and the
      app keeps to them rather than widen the pool to find more words. Every
      list word is planned, one a day, in the order
      <NuxtLink to="/docs/words#word-pool">Daily words</NuxtLink> gives. What an
      entry shows depends on what the sources hold. An origin is shown only
      where the app's dated copy of Wiktionary has an Etymology section for the
      word's reading. A pitch accent is shown only where the accent list and a
      second dictionary agree. The sections the sources have nothing for are
      named together in one line,
      <em>we don't have the data for these sections</em>, instead of guessing or
      disappearing.
    </p>
    <p>
      The app teaches words, not grammar, and stays that way. None of its
      sources lists grammar points and what each one means in a way that can be
      cited and checked. A grammar note written from memory or by a model would
      have no source behind it, and the app never makes such a claim. A grammar
      section would need such a source first.
    </p>

    <h3>What every word has, and what only some do</h3>
    <p>
      Every word has a reading, a meaning and a JLPT level. Everything else
      appears only where a source holds it, so each part of an entry reaches a
      different share of the words. So an entry leads with what you need to
      learn the word and treats its origin as extra depth, not a promise. The
      counts are those of the words that have opened, read from the API.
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

    <h2 id="how-it-is-browsed-and-how-it-looks">
      How it is used and how it looks
    </h2>
    <p>
      The words are the theme. When you want more than today's word, practise
      with the flashcards or do the day's reviews. You can also search the
      words, or look through their patterns, parts and kanji (<NuxtLink
        to="/docs/features"
        >Core features</NuxtLink
      >). The date in Japan sets the word on the front page, the season the app
      is dressed in and the day your reviews are due.
    </p>

    <DocDiagram
      label="The date in Japan sets the front page's word and the app's look"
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
      The front page shows one word. Which word depends only on the date, and on
      the level if you pick one, so the page is complete on every visit. It is a
      way in, not the whole app. You can go straight to the flashcards or to
      Explore, or search from the box under the word. A word's own page is at
      <code>/words/&lt;date&gt;</code>, its permanent link; nothing in the app
      lists, steps through or shows dates. Once the last word written has had
      its day, the words come round again from the first, and the front page
      says so.
    </p>
    <p>
      The front page also maps the sections of the app, each with a one-line
      summary, under a “What to study” heading. The map leaves out the docs,
      which have their own part further down the page.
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
          <strong>Fits whenever you study.</strong> A little every day is ideal
          but never required. Every page stands alone, reviews wait until you
          come back, and the front page always shows a word. There is one
          exception: a level you pick shows a word only once that level has an
          open word.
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
          the glow that follows the music and a swinging charm are decoration.
          They are gentle and never flash. You never need them to read or act,
          and they are off for readers who ask for less motion.
        </li>
      </ul>

      <h3>Device compatibility</h3>
      <ul>
        <li>
          <strong>Fits every device.</strong> The app is built to fit every
          device, from a narrow phone to a wide desktop screen. Pages are
          designed for a phone first and fill the width they are given. Wide
          figures and tables scroll inside their own box instead of widening the
          page. Nothing important needs a mouse to appear, so touch, keyboard
          and screen-reader readers get the same pages.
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
          <strong>Only your answers are kept.</strong> With the reviews set up,
          the answers you give are saved in your study database, and your
          progress, streak and stamps are counted from them (<NuxtLink
            to="/docs/learning#reviews"
            >Reviews</NuxtLink
          >). They are read only when you are signed in. Without the reviews no
          answer is stored.
        </li>
        <li>
          <strong>No tracking.</strong> No analytics and no profile. Your colour
          mode, season pick and music volume stay in your own browser. The
          server sees a request (a page, a day, a search) only to answer it, and
          records nothing of it. To limit how fast requests come, it counts them
          for each network address. That count is kept in memory and written
          nowhere (<NuxtLink to="/docs/api">API</NuxtLink>).
        </li>
        <li>
          <strong>Nothing leaves the app.</strong> Your own answers go to your
          study database and nowhere else. The app exports nothing (no download,
          no file for another tool) and sends nothing about you to anyone. It
          loads no third-party script, font or embed. The word data it shows is
          kept beside the code. The search box only asks the app for its answer.
          A link to a source is a citation you may follow, not something the app
          sends.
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
      label: "The app's look",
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
