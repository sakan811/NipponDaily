<template>
  <DocsBook slug="features">
    <template #lede>
      What the app does, each part described once. What the app is and the
      principles these follow are in
      <NuxtLink to="/docs/core-theme">Core theme</NuxtLink>. The front page
      opens a word of the day and maps the sections of the site; the header
      marks the section you are in, and the phone menu says what each holds.
      Everything else is there to explore.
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
    " vocabulary. A search box under it sends you to Explore for the words that match, and a map of the site's sections follows. Each section shows what its source holds for the word and otherwise says the data is missing.";
  const c = catalogue.value;
  return c
    ? `${base} ${c.total} words are written, ${rangeMonthsText(c)}, and ${c.open} have opened so far.`
    : base;
});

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
      "`/explore` searches every word that has opened, by the word, its reading (`taberu` finds 食べる) or its meaning, and narrows by JLPT level, layer, process, part of speech, how common the word is or the pattern of its pitch accent. A search lists the closest match first (the exact word or reading, then words that begin with it, then words that contain it). The filters, the order and the search live in the URL, so a search can be shared, and Back from a word returns to the same results at the same place. Upcoming words are never searched.",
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
      "`/kanji` lists every kanji a word that has opened is written with: KANJIDIC2's record of it, its stroke order, the shapes it contains and every word so far that uses it. A word does not use every reading or meaning of its kanji, and the page says so.",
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
      "Under an entry, the other words so far with exactly its reading and another spelling (橋, 箸 and 端 are all はし), each with the pitch accent its own entry shows.",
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
      "Where Wiktionary splits a word into parts with glosses, each morpheme is shown with its reading and that gloss, but only if the parts spell the word and join to its reading. When the text gives no split of a word written with kanji (and the okurigana after them), each part is one of its kanji with KANJIDIC2's reading and meaning, and the page says so. Otherwise no breakdown is shown, since any other split would be a guess.",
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
      "Every entry shows JMdict's part-of-speech tags, a “Common” mark when JMdict counts the word as common, JMdict's own register, field and dialect tags where every sense the meaning matches carries them (colloquial, polite, baseball, Kansai-ben…), its layer when the spelling, KANJIDIC2's readings, JMdict's loan source or the quoted text establish it — native 和語, Sino-Japanese 漢語, loanword 外来語 or hybrid 混種語 — and the processes its Wiktionary text mentions, or JMdict records (compounding, rendaku, clipping, ateji, sound change…), each defined on the page.  The word page sets these out in an At a glance list under the word.",
    group: READING,
    see: {
      to: "/docs/reading#processes",
      label: "Reading a word page for what the processes are",
    },
  },
  {
    title: "The Story, in Wiktionary's Words",
    description:
      "Where the word comes from is quoted line by line from Wiktionary's Etymology section for that reading, never paraphrased. Lines that hedge (“probably”, “unknown”) are flagged “Not settled” instead of being turned into a verdict. Where the same page also has sections for other readings of the spelling (抱く だく and いだく), they are quoted in a closed block of their own, labelled with their readings and never mixed into the word's origin.",
    group: READING,
  },
  {
    title: "Evidence for Every Claim",
    description: `Each entry quotes the Wiktionary lines it shows, taken from one dated dump, with a link to the page and its ${LICENCES.ccBySa4.name} licence. Only the one-line headline is hand-written.`,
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
      "Today's word at your JLPT level, starting points in Explore, flashcards of the open words and the kana at `/learn` (by level, or from an Explore search) that let you choose the answer, type it or turn the card, a card's sentence on request, any set opened by its number, the arrow keys to move between cards, a “Test yourself” switch on kanji, the kanji index by school grade and the pitch accent explained as you read it. Nothing about a visitor is saved.",
    group: READING,
    see: { to: "/docs/learning", label: "Learning" },
  },
  {
    title: "Reviews That Adapt",
    description:
      "With the reviews set up, words, kanji and kana come back just before you would forget them. A new card is shown before it is asked, or skipped ahead when you know it already. New words start from the easiest level and slow down while you miss a lot, new kanji come from the words you have begun, a missed card says what you mixed it up with and returns after a few others, a word you know is asked the harder way round, and a revision gathers what you know least.",
    group: READING,
    see: { to: "/docs/learning#reviews", label: "Learning" },
  },
  {
    title: "A Streak That Forgives",
    description:
      "The owner's days in a row, a daily goal, points, ranks and stamps, all counted from the answers already saved. A rest day does not break the streak, no answer is ever refused, and nothing runs out.",
    group: READING,
    see: { to: "/docs/learning#streak", label: "Learning" },
  },
  {
    title: "Your Progress",
    description:
      "With the reviews set up, `/progress` opens with what is left today, says how the last days compare with those before, counts the words, kanji and kana you have seen and know well, by JLPT level and school grade, and adds up what you answer on the free flashcards.",
    group: READING,
    see: { to: "/docs/learning#progress", label: "Learning" },
  },
  {
    title: `${CountWord(SEASON_IDS.length)} Seasons`,
    description: `The site follows the date in Japan: ${seasonsText}. Each one changes the palette, the shapes of cards, buttons and badges, and the falling petals, bubbles and fireflies, leaves or snow.`,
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
      "A hiragana/katakana chart with romaji and shape mnemonics at `/kana`, laid out as 学業守 omamori charms. Each kana in the main chart links to the words that use it in Explore, opens its stroke order (KanjiVG) on request, and a chart at the top jumps to each one. The example words in the sections below show their pitch accent. ",
    group: SEASONS,
  },
  {
    title: "Nothing Stored About You",
    description:
      "No accounts, no tracking. The site fetches words and counts (the season is worked out in your browser), and sends nothing about you back. Only your colour mode, season choice and music volume are remembered, in your own browser. The one part that keeps anything, the reviews on `/learn` and your progress on `/progress`, is off until you set it up on a copy of your own, and then opens for you alone.",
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
  [READING, EXPLORING, SEASONS, PRIVACY].map((title) => ({
    title,
    features: features.value.filter((f) => f.group === title),
  })),
);
</script>
