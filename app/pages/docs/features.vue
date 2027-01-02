<template>
  <DocsBook slug="features">
    <template #lede>
      What the app does to help you study for the JLPT, each part described
      once. The principles behind it are in
      <NuxtLink to="/docs/core-theme">Core theme</NuxtLink>. The front page
      opens a word of the day and lists the sections of the app. The header
      marks the section you are in, and the phone menu says what each one holds.
    </template>

    <template v-for="group in groups" :key="group.title">
      <h2>{{ group.title }}</h2>
      <section v-for="feature in group.features" :key="feature.title">
        <h3>{{ feature.title }}</h3>
        <p><RichText :text="feature.description" /></p>
        <p v-if="seeOf(feature).length">
          See
          <template v-for="(link, i) in seeOf(feature)" :key="link.to"
            >{{ i ? " and " : ""
            }}<NuxtLink :to="link.to">{{ link.label }}</NuxtLink></template
          >.
        </p>
      </section>
    </template>
  </DocsBook>
</template>

<script setup lang="ts">
import { computed } from "vue";
import DocsBook from "../../components/DocsBook.vue";
import RichText from "../../components/RichText.vue";
import { useCatalogue } from "../../composables/useCatalogue";
import { rangeMonthsText } from "~~/shared/catalogue";
import { JLPT_RANGE } from "~~/shared/jlpt";
import { CountWord, countWord } from "~~/shared/count";
import { MAX_EXAMPLES } from "~~/shared/limits";
import { SEASON_IDS, seasonsText as seasonsTextOf } from "~~/shared/seasons";
import { LICENCES } from "~~/shared/sources";

const seasonsText = seasonsTextOf();
// The word range and count come from GET /api/catalogue, never typed here.
const { catalogue } = useCatalogue();

const wordsFeature = computed(() => {
  const base =
    "The front page shows one word, picked by the date alone, and a new one opens at midnight in Japan (JST), all from the JLPT " +
    JLPT_RANGE +
    " vocabulary. A search box under it sends you to Explore for the words that match, and a map of the app's sections follows. Each section shows what its source holds for the word and otherwise says the data is missing.";
  const c = catalogue.value;
  return c
    ? `${base} ${c.total} words are written, ${rangeMonthsText(c)}, and ${c.open} have opened so far.`
    : base;
});

const LEARNING = "Studying";
const READING = "Reading a word";
const EXPLORING = "Exploring across words";
const SEASONS = "Looks and extras";
const PRIVACY = "Trust and privacy";

interface DocLink {
  to: string;
  label: string;
}

interface Feature {
  title: string;
  description: string;
  group: string;
  see?: DocLink | DocLink[];
}

const seeOf = (feature: Feature): DocLink[] =>
  feature.see ? [feature.see].flat() : [];

const features = computed<Feature[]>(() => [
  {
    title: "A Word of the Day",
    description: wordsFeature.value,
    group: READING,
    see: { to: "/docs/words", label: "Daily words" },
  },
  {
    title: "Explore by How Words Are Built",
    description:
      "`/explore` searches every word that has opened, by the word, its reading (`taberu` finds 食べる) or its meaning. You can narrow the results by JLPT level, layer, process, part of speech, how common the word is or its pitch accent pattern. A search lists the closest match first (the exact word or reading, then words that begin with it, then words that contain it). The filters, the order and the search are kept in the address, so a search can be shared. Back from a word returns you to the same place in the same results. Upcoming words are never searched.",
    group: EXPLORING,
    see: [
      { to: "/docs/words#explore", label: "Daily words for the filters" },
      {
        to: "/docs/reading#layers",
        label: "Reading a word page for what layers and processes are",
      },
    ],
  },
  {
    title: "Patterns Across the Vocabulary",
    description:
      "`/patterns` counts the same entries across words: layers, levels, processes and the sounds that voice inside a word. Every bar links into Explore, and the page says its counts describe these entries, not the language.",
    group: EXPLORING,
    see: { to: "/docs/words#patterns", label: "Daily words" },
  },
  {
    title: "The Parts, Across Words",
    description:
      "`/parts` gathers every part a “Taken apart” row has shown and lists the words each turns up in, grouped by the reading it takes there.",
    group: EXPLORING,
    see: [
      { to: "/docs/words#parts", label: "Daily words" },
      {
        to: "/docs/reading#processes",
        label: "Reading a word page for what the processes are",
      },
    ],
  },
  {
    title: "The Kanji",
    description:
      "`/kanji` lists every kanji used in the words that have opened. Each has KANJIDIC2's record of it, its stroke order, the shapes it contains and every word so far that uses it. A word does not use every reading or meaning of its kanji, and the page says so.",
    group: EXPLORING,
    see: { to: "/docs/words#kanji", label: "Daily words" },
  },
  {
    title: "In a Sentence",
    description:
      "Most entries show up to " +
      countWord(MAX_EXAMPLES) +
      " sentences that use the word, with their English translations, from Tatoeba's community collection. They are picked by fixed rules from one dated export, quoted unchanged, linked to their Tatoeba pages, and credited. Furigana is Tatoeba's own, drawn over a kanji only where it passes a check against the dictionaries and a contributor or a second source stands behind it; a word is shown in a sentence whose kanji are all read where one exists, and a reading that cannot be settled is left bare, not guessed. Nobody has reviewed them one by one, and the page says so.",
    group: READING,
  },
  {
    title: "More Like This",
    description:
      "Under each entry on its own page, a few other words that have opened and share a part, a process or a layer. Each card says exactly what is shared and links to more of it.",
    group: EXPLORING,
    see: { to: "/docs/words#related-words", label: "Daily words" },
  },
  {
    title: "Words That Sound the Same",
    description:
      "Under an entry are the other words so far with the same reading but another spelling (橋, 箸 and 端 are all はし). Each has the pitch accent its own entry shows.",
    group: EXPLORING,
    see: { to: "/docs/words#words-read-alike", label: "Daily words" },
  },
  {
    title: "Opposites and See Also",
    description:
      'Where JMdict gives the sense an entry\'s meaning came from an antonym or a "see also", the entry page names the words in a block of its own, as JMdict writes them. A word that has opened links to its day; one that has not is only named, never linked, and a spelling with several open words (上 is うえ, かみ and じょう) is not linked at all. Nothing is added to what JMdict says.',
    group: READING,
  },
  {
    title: "Taken Apart",
    description:
      "Where Wiktionary splits a word into parts, each part is shown with its reading and the meaning Wiktionary gives it. That happens only if the parts add up to the word's spelling and reading. When the quoted origin gives no split, the parts may be the word's kanji instead, each with any kana written after it. Their readings and meanings then come from KANJIDIC2, and the page says so. Otherwise no breakdown is shown, since any other split would be a guess.",
    group: READING,
  },
  {
    title: "How It Is Said",
    description:
      "Where the pinned Kanjium accent list and UniDic agree on a word, the entry shows its pitch accent; where they do not, only the accents they share, with what each gave.",
    group: READING,
    see: [
      { to: "/docs/reading#pitch", label: "Reading a word page for the names" },
      {
        to: "/docs/learning#pitch",
        label: "Learning for how to read the diagram",
      },
    ],
  },
  {
    title: "Which Layer, Which Process",
    description:
      "A short list under the word sets out what the sources say about it. It has JMdict's part-of-speech tags, and a “Common” mark when JMdict counts the word as common. Other JMdict tags say how, in which field or in which dialect a word is used (colloquial, polite, baseball, Kansai-ben…). They appear only when JMdict gives them for every one of its meanings that match the one shown. The layer is native 和語, Sino-Japanese 漢語, loanword 外来語 or hybrid 混種語. It is shown when the spelling, KANJIDIC2's readings, JMdict's loan source or the quoted text tells us. The processes are those the Wiktionary text mentions or JMdict records, such as compounding, clipping or a sound change. Each is defined on the page.",
    group: READING,
    see: {
      to: "/docs/reading#processes",
      label: "Reading a word page for what the processes are",
    },
  },
  {
    title: "The Story, in Wiktionary's Words",
    description:
      "Where the word comes from is quoted line by line from Wiktionary's Etymology section for that reading, never reworded. Where Wiktionary is not sure (“probably”, “unknown”), the origin is marked “Not settled”. The same Wiktionary page may also have sections for other readings of the spelling (抱く is だく and いだく). Those are quoted in a closed block of their own, labelled with their readings and never mixed into the word's origin.",
    group: READING,
  },
  {
    title: "Evidence for Every Claim",
    description: `Each entry quotes the Wiktionary lines it shows, taken from one dated copy, with a link to the page and its ${LICENCES.ccBySa4.name} licence. Only the one-line headline is hand-written.`,
    group: READING,
  },
  {
    title: "Share a Word",
    description:
      "A shared link unfolds into a card of the word in the colours of its season. It never shows a word before its day.",
    group: READING,
    see: { to: "/docs/words#sharing", label: "Daily words" },
  },
  {
    title: "Learn With It",
    description:
      "Flashcards of the words, kanji and kana at `/learn`, by JLPT level, school grade or script, or from an Explore search. On the words and the kana you choose the answer, type it or turn the card. The kanji can also be asked among others that look like them, or by a shape they contain. The reviews can also ask among look-alikes, with kana tiles, or with a gap in a word or a sentence. A card shows an example sentence when you ask for one. There is also today's word at your level, a “Test yourself” switch on kanji and the pitch accent explained as you read it.",
    group: LEARNING,
    see: { to: "/docs/learning", label: "Learning" },
  },
  {
    title: "Reviews That Adapt",
    description:
      "Spaced repetition: a word, kanji or kana you know comes back after a growing number of days, and one you missed comes back the same day. The days fit how well you remember, and when many cards are waiting, those about to fade come first. A new card is shown before it is asked, or put off for longer when you know it already. New words start from the easiest level, the most used first, and slow down while you miss a lot. New kanji come from the words you have started. A word you know is asked in the ways the JLPT asks: how it is read, how it is written or which word fits a sentence. The wrong choices are often words that look like it. A quick review asks only a few due cards, for a lazy day. A revision gathers what you know least.",
    group: LEARNING,
    see: { to: "/docs/learning#reviews", label: "Learning" },
  },
  {
    title: "A Streak That Forgives",
    description:
      "Your days in a row, a daily goal, points, ranks and stamps, all counted from the answers you have saved. A rest day does not break the streak, and there is no limit on how much you study.",
    group: LEARNING,
    see: { to: "/docs/learning#streak", label: "Learning" },
  },
  {
    title: "Your Progress",
    description:
      "`/progress` opens with what is left today and how the last days compare with those before. It counts the words, kanji and kana you have started and know well, by JLPT level and school grade. It also adds up what you answer on the free flashcards.",
    group: LEARNING,
    see: { to: "/docs/learning#progress", label: "Learning" },
  },
  {
    title: `${CountWord(SEASON_IDS.length)} Seasons`,
    description: `The look follows the date in Japan: ${seasonsText}. Each one changes the palette, the weave on the cards and the falling petals, bubbles and fireflies, leaves or snow.`,
    group: SEASONS,
    see: { to: "/docs/seasons", label: "Seasons" },
  },
  {
    title: "Pick Your Season",
    description:
      "The season button in the header lets you choose any season, or “Follow the season”. Your choice is kept in this browser only.",
    group: SEASONS,
    see: { to: "/docs/seasons#controls", label: "Seasons" },
  },
  {
    title: "Season Music",
    description:
      "The header's music button plays a looping background track for the season on screen. It is off every time the page loads.",
    group: SEASONS,
    see: { to: "/docs/seasons#controls", label: "Seasons" },
  },
  {
    title: "Kana Reference",
    description:
      "A hiragana/katakana chart with romaji and shape mnemonics at `/kana`, laid out as 学業守 omamori charms. Each kana in the main chart links to the words that use it in Explore, and can show its stroke order (KanjiVG). A chart at the top jumps to each one. The example words in the sections below show their pitch accent.",
    group: SEASONS,
  },
  {
    title: "Only Your Answers Are Kept",
    description:
      "No tracking. With the reviews set up, the answers you give are saved in your study database, and your progress is counted from them. Your colour mode, season choice and music volume are remembered in your own browser. Nothing else is stored.",
    group: PRIVACY,
  },
  {
    title: "Verified in CI",
    description:
      "Every entry is regenerated from its sources and checked independently in CI.",
    group: PRIVACY,
    see: { to: "/docs/data-integrity", label: "Data integrity" },
  },
  {
    title: "Dark Mode & Fallbacks",
    description:
      "A light and a dark palette for every season. When a fetch fails, the page says so.",
    group: SEASONS,
    see: { to: "/docs/error-states", label: "Error and fallback states" },
  },
]);

const groups = computed(() =>
  [LEARNING, READING, EXPLORING, SEASONS, PRIVACY].map((title) => ({
    title,
    features: features.value.filter((f) => f.group === title),
  })),
);
</script>
