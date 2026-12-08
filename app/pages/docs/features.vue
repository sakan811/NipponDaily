<template>
  <DocsBook slug="features">
    <template #lede>
      The sections and behaviours a reader gets, each described once. What the
      app is and the principles these follow are in
      <NuxtLink to="/docs/core-theme">Core theme</NuxtLink>. The front page
      opens a word of the day and maps the sections of the site; the header
      marks the section you are in, and the phone menu says what each holds.
      Everything else is there to explore, with no calendar to go through.
    </template>

    <template v-for="group in groups" :key="group.title">
      <h2>{{ group.title }}</h2>
      <section v-for="feature in group.features" :key="feature.title">
        <h3>{{ feature.title }}</h3>
        <p><RichText :text="feature.description" /></p>
        <p v-if="feature.see">
          See <NuxtLink :to="feature.see.to">{{ feature.see.label }}</NuxtLink
          >.
        </p>
      </section>
    </template>

    <p>
      Next, <NuxtLink to="/docs/words">Daily words</NuxtLink> describes how the
      words and pages are laid out, and
      <NuxtLink to="/docs/data-integrity">Data integrity</NuxtLink> where every
      claim comes from.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import { computed } from "vue";
import DocsBook from "../../components/DocsBook.vue";
import RichText from "../../components/RichText.vue";
import { useCatalogue } from "../../composables/useCatalogue";
import { rangeMonthsText } from "~~/shared/catalogue";
import { JLPT_RANGE } from "~~/shared/jlpt";
import { andList, CountWord, countWord } from "~~/shared/count";
import {
  MAX_EXAMPLES,
  PATTERN_MAX_COMBINATION,
  PATTERN_MIN_COMBINATION,
} from "~~/shared/limits";
import { SEASON_IDS, seasonsText as seasonsTextOf } from "~~/shared/seasons";
import { LICENCES } from "~~/shared/sources";
import {
  DEFAULT_EXPLORE_SORT,
  EXPLORE_SORT_IDS,
  EXPLORE_SORTS,
} from "~~/shared/word-labels";

const seasonsText = seasonsTextOf();
const exploreSortText = andList(
  EXPLORE_SORT_IDS.map((id) => EXPLORE_SORTS[id].label.toLowerCase()),
);
const defaultSortText = EXPLORE_SORTS[DEFAULT_EXPLORE_SORT].label.toLowerCase();

// The word range and count come from GET /api/catalogue, never typed here.
const { catalogue } = useCatalogue();

const wordsFeature = computed(() => {
  const base =
    "The front page shows one word, the same for every reader, and a new one opens at midnight in Japan (JST), all from the JLPT " +
    JLPT_RANGE +
    " vocabulary, first the words chosen for their origin, then the rest, easiest list first, and last the words that share a spelling with an earlier one, easiest list first again. “At my level” links under it show today's word from one level (" +
    JLPT_RANGE +
    ") alone, chosen by the date, the same for every reader, with the level kept in the address and nowhere else. A search box under it sends you to Explore for the words that match, and a map of the site's sections follows. Each section shows what its source holds for the word and otherwise says the data is missing: the origin needs a Wiktionary Etymology section, the pitch accent an accent list and a second dictionary that agree, the sentences a Tatoeba match.";
  const c = catalogue.value;
  return c
    ? `${base} ${c.total} words are written, ${rangeMonthsText(c)}, and ${c.open} have opened so far.`
    : base;
});

const READING = "Reading a word";
const EXPLORING = "Exploring across words";
const SEASONS = "Looks and extras";
const PRIVACY = "Trust and privacy";

interface Feature {
  title: string;
  description: string;
  group: string;
  see?: { to: string; label: string };
}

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
      "`/explore` searches every word that has opened — by the word, its reading (katakana, hiragana or romaji, so `taberu` finds 食べる) or its meaning. It narrows by JLPT level, layer (including “not stated”), process, part of speech, how common JMdict says the word is, or the pattern of its pitch accent (flat, head-high, middle-high, tail-high, or none shown). Pick several options in a group and choose whether a word needs any or all of them. Each option shows how many words it would leave. The list is in the order “Sort by” gives (" +
      exploreSortText +
      "; " +
      defaultSortText +
      " unless another is picked), with “Show more” for the rest, and the filters and the order live in the URL so a search can be shared. The order is not a filter. When nothing matches, “Clear filters” resets the search and every filter, and keeps the order. With no search or filter yet, a row of a few starting points, each named from the same labels as the filters, applies one in a tap. Upcoming words are never searched.",
    group: EXPLORING,
    see: {
      to: "/docs/reading#layers",
      label: "Reading a word page for what layers and processes are",
    },
  },
  {
    title: "Patterns Across the Vocabulary",
    description:
      "`/patterns` counts the same entries across words: how the vocabulary splits by layer, how each JLPT level's mix differs, which processes are most common and which turn up together, in pairs and in sets of " +
      countWord(PATTERN_MIN_COMBINATION) +
      " to " +
      countWord(PATTERN_MAX_COMBINATION) +
      ". Every bar links into Explore, and the page opens with a short summary of its largest counts (the layout is in Daily words). The page says what the counts can't tell you — they describe these entries, not the language. It also lists which sounds voice inside a word (ひ → び, か → が…), with the parts and words that show each change — a small, parser-derived sample, not a rule of the language. Two more sections count how the pitch accents the entries show split into patterns for each layer, and how long each level's words are in morae and kanji, and a last one lists the readings several words share and how often the pitch alone tells them apart.",
    group: EXPLORING,
  },
  {
    title: "The Parts, Across Words",
    description:
      "`/parts` gathers every part a “Taken apart” row has shown. Open one — 日, say — to see each word it turns up in, grouped by the reading it takes there (び, ひ, か, にち), with rendaku shown. Words that merely contain the character, with no breakdown naming it, are listed apart and claim nothing.",
    group: EXPLORING,
    see: {
      to: "/docs/reading#processes",
      label: "Reading a word page for what the processes are",
    },
  },
  {
    title: "The Kanji",
    description:
      "`/kanji` lists every kanji a word that has opened is written with. Open one — 日, say — for KANJIDIC2's record of it (on'yomi, kun'yomi, meanings, school grade, stroke count, newspaper rank), the order its strokes are drawn in (KanjiVG's, shown only where KanjiVG and KANJIDIC2 count the same number of strokes), the shapes EDRDG's KRADFILE lists it as containing (a lookup aid, not an etymology), with a few other kanji that contain the same shape, and every word so far that is written with it, grouped by JLPT level, easiest first. A word is tagged on'yomi or kun'yomi where one of its own parts is the kanji and that part's reading matches one of KANJIDIC2's readings of one kind exactly; otherwise it has no tag. A “Hide the readings” switch hides the readings and tags to practise, kept nowhere. The index can also be grouped by school grade (`?by=grade`), in teaching order. Each entry links its own kanji, and the page says a word doesn't use every reading or meaning of its kanji.",
    group: EXPLORING,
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
      "Under each entry on its own page, a few other words that have opened and share something with it: a part, a process or a layer. Each card says exactly what is shared and links to where you can see more of it. A word that shares only very common tags is not offered, and upcoming words never are.",
    group: EXPLORING,
  },
  {
    title: "Words That Sound the Same",
    description:
      "Under an entry, the other words so far with exactly its reading and another spelling (橋, 箸 and 端 are all はし), each beside the entry with the pitch accent its own entry shows, so you can see where the pitch tells them apart. Only the readings are compared.",
    group: EXPLORING,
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
      "Where the pinned Kanjium accent list gives a word's exact spelling and reading and UniDic gives the same accent, the entry shows its pitch accent: the reading with a line over the high morae and a ↓ after the one where the pitch falls, named flat (heiban), head-high (atamadaka), middle-high (nakadaka) or tail-high (odaka). A word the two do not agree on shows only the accents they share, and says what each gave; where both give several accents they are all shown.",
    group: READING,
    see: {
      to: "/docs/words",
      label: "Daily words for the pitch accent fields",
    },
  },
  {
    title: "Which Layer, Which Process",
    description:
      "Every entry shows JMdict's part-of-speech tags, a “Common” mark when JMdict counts the word as common, JMdict's own register, field and dialect tags where every sense the meaning matches carries them (colloquial, polite, baseball, Kansai-ben…), its layer when the spelling, KANJIDIC2's readings, JMdict's loan source or the quoted text establish it — native 和語, Sino-Japanese 漢語, loanword 外来語 or hybrid 混種語 — and the processes its Wiktionary text mentions, or JMdict records (compounding, rendaku, clipping, ateji, sound change…), each defined on the page. The word page sets these out in an At a glance list under the word, with a sticky nav of its sections; Daily words describes the order.",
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
    description: `Each entry quotes the Wiktionary lines it shows, taken from one dated dump, with a link to the page and its ${LICENCES.ccBySa4.name} license. Only the one-line headline is hand-written.`,
    group: READING,
  },
  {
    title: "Share a Word",
    description:
      "A shared link unfolds into a card: the word, its reading, meaning, level and layer, and the headline, in the colours of the season it falls in. It never shows a word before its day.",
    group: READING,
  },
  {
    title: "Practise Without Keeping Anything",
    description:
      "A “Test yourself” row on an entry covers its meaning or its reading until you tap them, and, where it has sentences, blanks the word in them, covers their translations (each can be shown on its own) or hides the readings over their kanji. Every switch stays where it is when pressed, so keyboard focus stays on it. All of it lives in the page alone: nothing is saved, and the next word starts with everything showing.",
    group: READING,
  },
  {
    title: `${CountWord(SEASON_IDS.length)} Seasons`,
    description: `The site follows the Japanese calendar: ${seasonsText}. Each one changes the palette, the shapes of cards, buttons and badges, and the falling petals, bubbles and fireflies, leaves or snow.`,
    group: SEASONS,
    see: { to: "/docs/seasons", label: "Seasons" },
  },
  {
    title: "Pick Your Season",
    description:
      "The season button in the header lets you choose any season, or “Follow the calendar”. Your choice is kept in this browser only.",
    group: SEASONS,
  },
  {
    title: "Season Music",
    description:
      "The header's music button plays a looping background track for the season on screen. Every track is mastered to the same loudness, and changing season while the music plays crossfades into the new season's track, unless both seasons share one. It is off every time the page loads, and the volume you choose is remembered in this browser.",
    group: SEASONS,
  },
  {
    title: "Kana Reference",
    description:
      "A hiragana/katakana chart with romaji and shape mnemonics at `/kana`, laid out as 学業守 omamori charms and ema plaques. Each kana in the main chart links to the words that use it in Explore.",
    group: SEASONS,
  },
  {
    title: "Nothing Stored About You",
    description:
      "No accounts, no tracking. The site fetches words and counts (the season is worked out in your browser), and sends nothing about you back. Only your color mode, season choice and music volume are remembered, in your own browser.",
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
      "A light and a dark palette for every season. When a fetch fails or the words run out, the page says so.",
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
