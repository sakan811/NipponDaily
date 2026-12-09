<template>
  <DocsBook slug="learning">
    <template #lede>
      How to learn with NipponDaily: pick a level, find words to start with,
      cover what you know and check yourself, and read the pitch accent. The app
      keeps nothing about you while you do it. What each term means is in
      <NuxtLink to="/docs/reading">Reading a word page</NuxtLink>.
    </template>

    <h2 id="level">Study one level</h2>
    <p>
      The front page opens one word a day, the same for everyone. Under it, “At
      my level” links ({{ levelLinks }}) show today's word from that level
      alone. The date alone picks it, so every reader at a level sees the same
      word, and the level is kept in the address (<code
        >/?level={{ firstLevel }}</code
      >) and nowhere else. What a level is, is under
      <NuxtLink to="/docs/reading#level">The JLPT level</NuxtLink>; how the word
      is chosen is in <NuxtLink to="/docs/words">Daily words</NuxtLink>.
    </p>

    <h2 id="starting">Find words to start with</h2>
    <p>
      Explore opens on a row of starting points when nothing is searched or
      filtered yet: a few ready-made searches for a reader with no question.
      Each applies its filters in one tap and is named from the same labels the
      filters use, so you can then narrow it further. The filters themselves are
      under
      <NuxtLink to="/docs/features">Core features</NuxtLink>.
    </p>

    <h2 id="practise">Test yourself on a word</h2>
    <p>
      Every word page has a “Test yourself” row of switches. Each hides one
      thing until you ask for it:
    </p>
    <ul>
      <li>Cover the meaning, and tap “Show the meaning” to check.</li>
      <li>Cover the reading, and tap “Show the reading” to check.</li>
      <li>
        Where the entry has sentences: blank the word in them, cover their
        translations (each can be shown on its own), or hide the furigana over
        their kanji (where a sentence has any).
      </li>
    </ul>
    <p>
      A switch stays where it is when pressed, so keyboard focus stays on it.
      Nothing is saved: the page says so, and the next word starts with
      everything showing.
    </p>

    <h2 id="kanji">Learn the kanji</h2>
    <p>
      A kanji page gives KANJIDIC2's on'yomi and kun'yomi, then every word so
      far written with it. A “Hide the readings” switch under “Test yourself”
      hides the kanji's readings, the readings of the words under it and their
      tags, so you can say them first. It resets with the next kanji and keeps
      nothing.
    </p>
    <p>
      A word is tagged {{ KANJI_TERMS.onyomi.label }} or
      {{ KANJI_TERMS.kunyomi.label }} where one of its own parts is this kanji
      and that part's reading is one of the kanji's readings above. Where it is
      not, no tag is shown, rather than a guess. The terms are explained under
      <NuxtLink to="/docs/reading#kanji">Kanji readings</NuxtLink>.
    </p>
    <p>
      The kanji index lists the kanji by how often they turn up in the words,
      or, with “School grade” (<code>/kanji?by=grade</code>), by the grade
      KANJIDIC2 gives them, in teaching order: from “{{ gradeFirst }}” through
      “{{ gradeSecondary }}” and “{{ gradeNames }}”, to the kanji with “{{
        KANJI_UNGRADED_LABEL
      }}”.
    </p>

    <h2 id="pitch">Read the pitch accent</h2>
    <p>
      The pitch accent section of a word page is written to be read without
      knowing the names. A one-line key sits above the diagram: a line over a
      kana means the voice is high there, and ↓ marks where it drops. The fall
      is also named by its kana and beat (“falls after
      <span lang="ja">が</span> (beat 2)”), and the same contour is written out
      in words for a screen reader. A “How to read the diagram” note under it
      says that a kana with no line is low and that with no ↓ the pitch stays
      high to the end. It also says what a mora is:
    </p>
    <p><JaText :text="MORA_NOTE" /></p>
    <p>
      The names of the patterns (flat, head-high and the rest) are under
      <NuxtLink to="/docs/reading#pitch">Pitch accent</NuxtLink>. Where the
      sources do not agree on an accent, the page shows only what they share and
      says what each gave; the rules are in
      <NuxtLink to="/docs/words">Daily words</NuxtLink>.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import JaText from "../../components/JaText.vue";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  KANJI_TERMS,
  KANJI_UNGRADED_LABEL,
  kanjiGradeLabel,
} from "~~/shared/word-labels";
import { MORA_NOTE } from "../../utils/pitch";

const levelLinks = ["All", ...JLPT_LEVELS].join(", ");
const firstLevel = JLPT_LEVELS[0];
const gradeFirst = kanjiGradeLabel(1);
const gradeSecondary = kanjiGradeLabel(8);
const gradeNames = kanjiGradeLabel(9);
</script>
