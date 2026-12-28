<template>
  <DocsBook slug="words">
    <template #lede>
      One entry per day, in <code>data/words/</code>. This chapter says what an
      entry holds, when its day opens, and how the app reads across the entries
      without adding a claim.
    </template>

    <h2>An entry</h2>
    <p>
      A <code>WordEntry</code> (<code>types/index.ts</code>). The range written
      so far is <CatalogueRange />.
    </p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Field</th>
            <th>Meaning</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in fields" :key="f.name">
            <td>
              <code>{{ f.name }}</code>
            </td>
            <td><RichText :text="f.meaning" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      The page shows <code>register</code>, <code>field</code> and
      <code>dialect</code> in the <strong>At a glance</strong> list, each beside
      its name, and <code>pitch</code> in a section of its own (<code
        >app/utils/pitch.ts</code
      >
      only lays the number over the word's own kana). The terms are in
      <NuxtLink to="/docs/reading#pitch">Reading a word page</NuxtLink> and how
      to read the diagram in
      <NuxtLink to="/docs/learning#pitch">Learning</NuxtLink>. The accent is the
      word's own: how it changes in a compound, with a particle or in a sentence
      is not shown, and where several accents are kept all are shown, without
      saying which is more usual. Neither adds a claim.
    </p>
    <p>
      The page opens with the term and its reading, then the meaning under them.
      Next is an <strong>At a glance</strong> list of the facts the entry holds:
      level, part of speech, layer, processes, pitch and the rest. Most values
      link to Explore on the words that share them, and a value that names no
      filter is plain text. A sticky section nav follows, with a count for each
      section that has data. Then come the pitch accent, Taken apart, In a
      sentence and What Wiktionary says. What the labels mean is last, and keeps
      JMdict's part-of-speech tags word for word. No count is typed here: the
      page reads them from the entry.
    </p>
    <p>
      A hedge in a quoted line (“probably”, “unknown”…) is detected when the
      page renders (<code>isHedged</code> in <code>shared/word-labels.ts</code>)
      and shown as “{{ HEDGED.label }}”. Where each field comes from is in
      <NuxtLink to="/docs/data-integrity#provenance">Data integrity</NuxtLink>.
    </p>

    <h2 id="when-a-day-opens">When a day opens</h2>
    <p>
      Dates are JST (<code>shared/jst.ts</code>). <code>todayJst()</code> shifts
      UTC to the date in Japan, so a new word opens at midnight there. A front
      page left open turns to it by itself. With no <code>date</code>,
      <code>GET /api/daily-word</code> serves today's word: it always has one
      and never serves a word that has not opened. After the catalogue's last
      day the words repeat from the first, in order. An explicit
      <code>date</code> serves that day's word; when each request fails is in
      <NuxtLink to="/docs/api">API</NuxtLink>.
    </p>
    <p>
      A reader who studies one level can ask for
      <code>GET /api/daily-word?level=N5</code> (the home page's level links,
      <code>/?level=N5</code>, see
      <NuxtLink to="/docs/learning#level">Learning</NuxtLink>).
      <code>levelEntryForDate()</code> draws from that level's words that have
      opened, in catalogue order, by the number of days since the first word
      modulo the size of that pool. The date alone decides it, so nothing about
      a reader is stored: the level lives in the address. The pool grows by the
      level's words until the catalogue's last day, so the step from one day to
      the next is not a fixed cycle until then.
    </p>

    <DocDiagram
      label="How GET /api/daily-word decides what to answer"
      :nodes="flow.nodes"
      :edges="flow.edges"
    />

    <ul>
      <li>
        <strong>No future leaks.</strong> The API rejects a future
        <code>date</code> (<code>400</code>); the Explore functions read open
        days only, so filtering cannot find a word early.
      </li>
    </ul>

    <h2>Reading across the words</h2>
    <p>
      Everything here derives from fields entries already have, reads
      <strong>open days only</strong> (<code>today</code> is always a
      parameter), and adds no new claim.
    </p>

    <h3 id="parts">Parts</h3>
    <p>
      <code>/parts</code> and <code>/parts/&lt;text&gt;</code>: the morpheme
      index. A part page groups its words by the reading the part has in each
      (<span lang="ja">日</span> → <span lang="ja">び</span>,
      <span lang="ja">ひ</span>, <span lang="ja">か</span>,
      <span lang="ja">にち</span>), with rendaku shown as “from
      <span lang="ja">ひ</span>”. <code>alsoIn</code> lists open words whose
      <em>spelling</em> contains a kanji part but whose breakdown doesn't name
      it, flagged on the page as claiming nothing. Coverage is bounded by the
      sources and the parsers. A word the dump has no Etymology section for has
      no parts, and neither has a word whose text gives no clean split.
      Single-character words, a single kanji with its okurigana (<span lang="ja"
        >抱く</span
      >) and many loanwords have none either. The sitemap lists parts seen in
      more than one open word.
    </p>

    <h3 id="kanji">Kanji</h3>
    <p>
      <code>/kanji</code> and <code>/kanji/&lt;character&gt;</code>: every kanji
      an open word is written with. A kanji's page shows KANJIDIC2's own record
      of it (its on'yomi and kun'yomi, meanings, school grade, stroke count and
      newspaper frequency rank) and the order its strokes are drawn in. Beside
      them are the open words that contain it, grouped by their JLPT level:
      easiest first, and oldest first within a level. A word is tagged
      <code>on</code> or <code>kun</code> where one of its own parts is the
      kanji and that part's reading (before rendaku) equals a KANJIDIC2 reading
      of one kind. Otherwise it has no tag. It is built from the spellings and
      parts of the entries alone, so it adds no claim about a word: the record
      describes the character, and a word does not use every reading or meaning
      listed. A kanji used only by an upcoming word is a <code>404</code>, like
      a part. The records are <code>data/reference/kanji.json</code>, made
      offline by <code>pnpm data:kanji</code> from the level snapshots. The
      strokes are <code>data/reference/strokes.json</code>, made by
      <code>pnpm data:strokes</code> from a pinned KanjiVG release. A kanji's
      strokes are kept only where KanjiVG draws as many as KANJIDIC2 counts, so
      a kanji with fewer or more shows none. <code>shared/kanji.ts</code> reads
      those and the shapes (server only, like the other modules that see every
      entry), and the page draws the strokes one at a time, numbered at their
      start (<code>KanjiStrokes</code>). Under them it names the shapes the
      character contains, from
      <code>data/reference/components.json</code> (<code
        >pnpm data:components</code
      >, EDRDG's KRADFILE). They are a lookup aid: they say what the character
      contains and not where it comes from. A shape that is itself a kanji of an
      open word is linked, with a few other kanji that contain it. Each entry
      links its kanji, and the sitemap lists kanji seen in more than one open
      word.
    </p>

    <h3 id="explore">Explore</h3>
    <p>
      <code>/explore</code> reads these query parameters through
      <code>server/utils/explore-filters.ts</code>; the page has one form,
      <code>WordFilters</code>. Different filters always narrow together.
    </p>
    <div class="table-wrap charm charm--tile charm--scroll">
      <table>
        <thead>
          <tr>
            <th>Parameter</th>
            <th>Rule</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>q</code></td>
            <td>
              Term, kana or meaning. Katakana folds to hiragana; romaji reads as
              kana and matches the readings only, by sound:
              <code>tsuzuku</code> finds <span lang="ja">つづく</span>,
              <code>dotchi</code> finds <span lang="ja">どっち</span> and
              <code>koohii</code> finds <span lang="ja">コーヒー</span>. Several
              words (split at any space, punctuation aside) keep a word that
              holds the whole text or every one of them.
            </td>
          </tr>
          <tr>
            <td>
              <code>level</code>, <code>stratum</code>, <code>process</code>,
              <code>pos</code>, <code>frequency</code>, <code>pitch</code>,
              <code>part</code>
            </td>
            <td>
              Filters. Choices join by commas
              (<code>?process=rendaku,compound</code>).
            </td>
          </tr>
          <tr>
            <td><code>match</code></td>
            <td>
              How choices combine: default, a word needs <em>any</em>;
              <code>match=all</code>, it needs <em>every</em> process, part of
              speech and accent pattern. A word has one level, one layer and one
              frequency group, so those always read as “any”.
            </td>
          </tr>
          <tr>
            <td><code>sort</code></td>
            <td>
              Orders the matches before the list is cut; not a filter. Default:
              {{ EXPLORE_SORTS[defaultSortFor(true)].label.toLowerCase() }}
              with search text,
              {{ EXPLORE_SORTS[DEFAULT_EXPLORE_SORT].label.toLowerCase() }}
              without.
            </td>
          </tr>
          <tr>
            <td><code>limit</code></td>
            <td>
              <code>words</code> holds the first {{ EXPLORE_PAGE_SIZE }}; “Show
              more” raises <code>limit</code> by a page, up to
              {{ MAX_EXPLORE_LIMIT }}. A larger value is a <code>400</code>, so
              the list never reaches the browser whole.
            </td>
          </tr>
          <tr>
            <td><code>offset</code></td>
            <td>
              Whole number from 0 (negative or non-numeric is a
              <code>400</code>). Skips that many sorted matches, so a long list
              reads in sets (Learn deals {{ LEARN_SET_SIZE }} at a time). Past
              the end lists nothing.
            </td>
          </tr>
          <tr>
            <td><code>count</code> (in the answer)</td>
            <td>
              Every match, whatever <code>limit</code> and
              <code>offset</code> say.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      Best-match order puts first a word that spells, reads or means exactly the
      text, then one that begins with it, then one that contains it. Within
      each, the more common word (JMdict's priority codes) comes first, then the
      easier level. After “Show more”, focus moves to the count line, so the
      keyboard does not lose its place.
    </p>
    <p>
      The layer <code>unstated</code> picks the words with no stated layer.
      <code>pos</code> filters on a coarse group of JMdict's tags ({{
        posText
      }}; <code>POS_GROUPS</code> in <code>shared/word-labels.ts</code>),
      because JMdict's own wording of the tags is long. The entry keeps the tags
      as they are, and a word can fall in more than one group.
      <code>frequency</code> filters on how common JMdict says a word is, from
      the priority codes its entry keeps (<code>FREQUENCY_GROUPS</code>). A word
      is <em>{{ frequencyLabel("common") }}</em> when its spelling or reading is
      in the first tier of a list JMdict draws on (<code>{{
        COMMON_PRIORITY_TEXT
      }}</code
      >, the codes JMdict itself counts as common). It is
      <em>{{ frequencyLabel("less") }}</em> when it has only other codes and
      <em>{{ frequencyLabel("unlisted") }}</em> when it has none. Having none
      says the word is outside those lists, not that it is rare.
      <code>pitch</code> filters on the patterns of the accents the entry shows:
      flat, head-high, middle-high or tail-high. <code>pitchTypesOf</code> in
      <code>app/utils/pitch.ts</code> names them, for the entry page and
      Patterns too. <code>unstated</code> picks the words that show no accent,
      and a word given several accents has the pattern of each. Each facet's
      counts are taken over the words the <em>other</em> filters leave, so an
      option never promises a count it can't deliver. Filters live in the URL;
      an unknown value in a hand-edited URL is dropped and the page says which
      filter was left out, while the API answers <code>400</code>.
    </p>

    <h3 id="patterns">Patterns</h3>
    <p>
      <code>/patterns</code> counts the words by layer, level and process, by
      level × layer and process × layer, and by process pair. Beyond the pairs
      it counts sets of {{ countWord(PATTERN_MIN_COMBINATION) }} to
      {{ countWord(PATTERN_MAX_COMBINATION) }} tags (processes plus the layer,
      such as rendaku, compound and native). Each set has up to
      {{ countWord(PATTERN_EXAMPLE_LIMIT) }} example words and links into
      Explore with <code>match=all</code>.
    </p>
    <p>
      Another section lists every part whose recorded <code>base</code> differs
      from its <code>reading</code>, classed from the two spellings. The change
      is a voiced first kana (<span lang="ja">ひ</span> →
      <span lang="ja">び</span>), a reading ending in <span lang="ja">っ</span>,
      or other. <span lang="ja">ち</span> → <span lang="ja">じ</span> and
      <span lang="ja">つ</span> → <span lang="ja">ず</span> count as voiced,
      being the merged voiced sounds. A part that only ends in
      <span lang="ja">っ</span> is listed here, but does not make its word
      rendaku.
    </p>
    <p>
      The page says the counts describe these entries (a JLPT
      {{ JLPT_RANGE }}
      sample, parser-derived tags), not the language. The catalogue is lopsided
      by how it was filled: the words chosen for their origin, then each list in
      turn. So a stretch of days can hold mostly one level or one script, and
      the counts show more of it than the language would.
    </p>
    <p>
      Two sections read fields other than the tags. One sorts the pitch accents
      the entries show into flat, head-high, middle-high and tail-high for each
      layer. An accent counts once, so a word with two counts in both, and a
      word with none shown is left out. The other gives the mean number of morae
      and kanji of each level's words. A last section compares readings alone.
      It counts the readings two or more open words share, those of them that
      show an accent for every word, and those the pitch alone tells apart
      (every word shows one and no two share one). It then lists the
      {{ SOUND_ALIKE_GROUP_LIMIT }} readings with the most words, each word with
      the accents its entry shows.
    </p>

    <p>
      The page opens with an <strong>At a glance</strong> box that names the
      largest layer, the most common process and the most frequent process pair,
      each linked into Explore. A sticky contents nav follows the page's
      sections, and a long list is folded behind a “Show all” toggle. Before it
      is opened, the first {{ PATTERN_PREVIEW_GROUPS }} processes, pairs, larger
      sets, sound changes or groups of words that sound the same show. Under a
      sound change, the first {{ PATTERN_PREVIEW_ROWS }} readings show.
    </p>

    <h3 id="related-words">Related words</h3>
    <p>
      Under an entry on <code>/words/&lt;date&gt;</code>: up to
      {{ RELATED_LIMIT }} other open words, scored {{ RELATED_PART_WEIGHT }} per
      shared part plus <code>1 − (fraction of open words carrying it)</code> for
      each shared process and for a shared layer. Below
      {{ RELATED_MIN_SCORE }} a word is not offered. Each card names what is
      shared and links to <code>/parts/&lt;text&gt;</code> or
      <code>/explore</code>. The row is hidden when the fetch fails or nothing
      clears the minimum.
    </p>

    <h3 id="words-read-alike">Words read alike</h3>
    <p>
      Under an entry, the other open words whose reading is the same once
      katakana is folded to hiragana (<code>readingKey</code> in
      <code>shared/related.ts</code>) and whose spelling differs:
      <span lang="ja">橋</span>, <span lang="ja">箸</span> and
      <span lang="ja">端</span> are all <span lang="ja">はし</span>. Each is
      shown with the pitch accents its own entry shows, marked with ↓ where the
      pitch falls, and the entry itself comes first so the accents stand side by
      side; a word whose entry shows none says so. Only the readings are
      compared, so the block claims nothing about how the words are related, and
      nothing that has not opened is listed.
    </p>

    <h2 id="sharing">Sharing a word</h2>
    <p>
      <strong>The share image</strong>, <code>GET /og.png?date=…</code>, is what
      a shared link shows as its preview. The app serves it and sends nothing to
      anyone. It is derived from fields the entry already has, reads open days
      only and adds no claim. It is a {{ OG_WIDTH }} by {{ OG_HEIGHT }} PNG of
      the word, its reading, meaning, level, layer and headline, drawn as an
      omamori like the app's own cards. It has a woven rim in the palette of the
      season its day falls in, a silk face with a stitched line, and the knotted
      cord. The credit of the sources it draws on runs along its foot. The
      page's Open Graph and Twitter tags point at it, so a shared link unfolds
      into the card. It is drawn on the server by satori and resvg
      (<code>shared/og-card.ts</code>, <code>server/utils/og-image.ts</code>)
      and is served outside <code>/api/</code> so that
      <code>robots.txt</code> does not stop a link preview from fetching it. A
      future, malformed or unknown date is a <code>404</code> rather than a
      <code>400</code>, so the image cannot be used to learn a word early.
    </p>
    <p>
      The card draws Japanese in Zen Old Mincho and Latin in Outfit, the site's
      two faces, from subsets bundled in <code>server/assets/og/</code> (<code
        >pnpm assets:og-font</code
      >, see <NuxtLink to="/docs/authoring">Adding and fixing words</NuxtLink>).
      Zen Old Mincho has no macron vowels, which Outfit supplies, and neither
      has IPA symbols or a few rare kanji. A headline with a character neither
      can draw is left off the card, never shown with empty boxes, and
      <code>glyphs.json</code> lists what can be drawn so a test can say how
      often that happens.
    </p>

    <h2 id="word-pool">The word pool</h2>
    <p>
      The pool is the community JLPT lists (one CSV per level,
      {{ JLPT_RANGE }}), cross-referenced against JMdict and KANJIDIC2. It
      exists only as the committed <code>{{ REFERENCE_FILES }}</code> snapshots.
      <code>scripts/lib/word-list.mjs</code> holds the parsing, the reading and
      meaning overrides and the gloss cross-check.
    </p>
    <p>
      A handful of words appear at more than one level with the same reading;
      <code>dedupeAcrossLevels()</code> keeps each at the lowest, and the few
      that coincide once their corrections are applied (<span lang="ja"
        >キロ</span
      >) count as one. A shared spelling with a <em>different</em> reading
      (<span lang="ja">開く あく</span> and <span lang="ja">ひらく</span>) is a
      different word. An entry's <code>term</code>, <code>kana</code>,
      <code>level</code> and <code>meaning</code> must equal a pool word.
    </p>
    <p>
      The catalogue is the pool, one word a day. The words that were chosen for
      their origin come first and carry a headline; the rest of the pool
      follows, easiest list first, without one. Last come the words that share a
      spelling with an earlier one (<span lang="ja">後 あと</span>, then
      <span lang="ja">後 ご</span>), easiest list first again; such a word
      carries a headline when the dump has an Etymology section for its reading.
      A word shows an origin only if the pinned dump has an Etymology section
      for its own reading, because every claim is quoted from one. Without it
      the entry has no <code>sources</code>, no <code>morphemes</code>, no
      headline and no dump date, and the page says the data is missing in those
      sections. Its layer and processes come from KANJIDIC2 and JMdict alone.
      The same goes for the example sentences and the pitch accent. One spelling
      can be several words: <span lang="ja">後 あと</span> and
      <span lang="ja">後 ご</span> are two pool words and two entries, so the
      plan names the reading (<code>kana</code>), and the sentence and pitch
      snapshots are keyed by spelling and reading together.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import DocDiagram from "../../components/DocDiagram.vue";
import CatalogueRange from "../../components/CatalogueRange.vue";
import RichText from "../../components/RichText.vue";
import type { DiagramSpec } from "../../utils/diagram";
import { JLPT_RANGE, REFERENCE_FILES } from "~~/shared/jlpt";
import {
  HEDGED,
  COMMON_PRIORITY_TEXT,
  DEFAULT_EXPLORE_SORT,
  EXPLORE_SORTS,
  defaultSortFor,
  FREQUENCY_GROUPS,
  POS_GROUP_IDS,
  POS_GROUPS,
} from "~~/shared/word-labels";
import type { FrequencyGroup } from "~~/types/index";
import { countWord } from "~~/shared/count";
import {
  EXPLORE_PAGE_SIZE,
  LEARN_SET_SIZE,
  MAX_EXPLORE_LIMIT,
  MAX_EXAMPLES,
  SOUND_ALIKE_GROUP_LIMIT,
  PATTERN_EXAMPLE_LIMIT,
  PATTERN_MAX_COMBINATION,
  PATTERN_MIN_COMBINATION,
  PATTERN_PREVIEW_GROUPS,
  PATTERN_PREVIEW_ROWS,
  RELATED_LIMIT,
  RELATED_MIN_SCORE,
  RELATED_PART_WEIGHT,
  OG_HEIGHT,
  OG_WIDTH,
} from "~~/shared/limits";

const posText = POS_GROUP_IDS.map((id) =>
  POS_GROUPS[id].label.toLowerCase(),
).join(", ");
const frequencyLabel = (id: FrequencyGroup): string =>
  FREQUENCY_GROUPS[id].label.toLowerCase();

const fields = [
  { name: "date", meaning: "`YYYY-MM-DD`, JST." },
  {
    name: "term, kana, meaning, level",
    meaning:
      "From the JLPT word list, after the corrections in `shared/meanings.ts`.",
  },
  {
    name: "pos",
    meaning:
      "JMdict's own part-of-speech tags, word for word, for the sense the meaning came from.",
  },
  {
    name: "priority?",
    meaning:
      "JMdict's priority codes for the spelling and reading (`ichi1`, `news1`, `nf05`…), verbatim; left out when JMdict tags neither.",
  },
  {
    name: "register?, field?, dialect?",
    meaning:
      "JMdict's tags for how the word is used (`colloquial`, `polite (teineigo) language`, `slang`…), the field it belongs to (`medicine`, `baseball`…) and its dialect (`Kansai-ben`…), verbatim; each is a tag every sense the meaning matched carries, and is left out when there is none.",
  },
  {
    name: "pitch?",
    meaning:
      "The mora after which the pitch falls, as the pinned Kanjium accent list gives it for this exact spelling and reading (`0`: it never falls, `1`: after the first mora…) and UniDic gives it too; several when both give several. Left out when they share none.",
  },
  {
    name: "pitchDisagreement?",
    meaning:
      "`{ kanjium, unidic }`: the accents each source gave where both have one for this spelling and reading and the sets differ; the ones they share are in `pitch`. Left out when they agree, or UniDic has none.",
  },
  {
    name: "antonyms?, seeAlso?",
    meaning:
      "`{ term, kana? }[]`: the words JMdict gives as the opposite (`ant`) of the sense the meaning came from, and the words it says to see (`xref`), as it writes them. Left out when it gives none.",
  },
  {
    name: "stratum?",
    meaning:
      "`wago`, `kango`, `gairaigo` or `hybrid`; stated only when the spelling, KANJIDIC2, JMdict's loan source or the quoted text establishes it.",
  },
  {
    name: "processes",
    meaning:
      "Keyword tags found in the quoted text (`WORD_PROCESSES`), plus the ones JMdict independently records: a coinage made in Japan, an ateji, gikun or jukujikun spelling or reading (for a word written with kanji), a loan source.",
  },
  {
    name: "headline?",
    meaning:
      "The only hand-written field. Left out for a word with no origin to hook.",
  },
  {
    name: "morphemes[]",
    meaning:
      "`text`, surface `reading` (hiragana; the single part of a loanword keeps its katakana), `base?` when rendaku or sokuon changed it, `meaning`, `irregular?`, and `glossSource?` (`kanjidic2` when the meaning is KANJIDIC2's, not Wiktionary's; a part may carry the okurigana written after its kanji). Empty when the source gives no clean split.",
  },
  {
    name: "sources[]",
    meaning:
      "`{ quote }`: one verbatim line of Wiktionary's Etymology section for this reading. Empty when the dump has none for it.",
  },
  {
    name: "otherReadings[]?",
    meaning:
      "`{ readings, quotes }`: the Etymology sections the same Wiktionary page declares for other readings of the spelling (抱く だく next to いだく), verbatim and in the page's order, one entry per section. Shown apart from the origin and never used for the parts, layer or processes. Left out when the page has none or the entry has no origin.",
  },
  {
    name: "examples[]?",
    meaning:
      "`{ id, ja, en, enId, form, furigana? }`: up to " +
      MAX_EXAMPLES +
      " example sentences from the pinned Tatoeba export, with their translations, unchanged. `id` and `enId` are Tatoeba's numbers and `form` is the word as the sentence writes it. `furigana` cuts `ja` into parts that join back to it, `[text]` or `[kanji, reading]`, and is left out when no kanji got a verified reading; a kanji whose reading the sources cannot settle stays bare in it. The whole field is left out when no sentence qualifies.",
  },
  {
    name: "wiktionaryDump?",
    meaning: "Date of the pinned Wiktionary dump; left out with the sources.",
  },
];

const flow: Required<Pick<DiagramSpec, "nodes" | "edges">> = {
  nodes: [
    {
      id: "req",
      label: "Request",
      sub: "?date=… or ?level=…",
      col: 0,
      row: 1.5,
      kind: "actor",
    },
    {
      id: "bad",
      label: "400",
      sub: "future, malformed, or level + date",
      col: 1,
      row: 0,
      kind: "ghost",
    },
    {
      id: "entry",
      label: "The day's entry",
      sub: "no date: today; a level: from its own words",
      col: 1,
      row: 1.5,
    },
    {
      id: "none",
      label: "404",
      sub: "past day, no entry, or no word at the level",
      col: 1,
      row: 3,
      kind: "ghost",
    },
    {
      id: "payload",
      label: "Entry",
      sub: "the word",
      col: 2,
      row: 1.5,
      kind: "check",
    },
  ],
  edges: [
    { from: "req", to: "bad", out: "r", into: "l" },
    { from: "req", to: "entry" },
    { from: "req", to: "none", out: "r", into: "l" },
    { from: "entry", to: "payload" },
  ],
};
</script>
