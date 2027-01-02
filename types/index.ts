import type { PitchType } from "../app/utils/pitch";
import type { CardDeck, Recall } from "../shared/review";
import type { Streak } from "../shared/streak";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  count?: number;
  timestamp: string;
}

// --- JLPT ---

/** The JLPT levels the daily words are drawn from — see shared/jlpt.ts's
 *  JLPT_LEVELS for the runtime-checkable version of this same set. */
export type JlptLevel = "N5" | "N4" | "N3" | "N2" | "N1";

// --- DAILY WORD ---

/** Which layer of the Japanese vocabulary a word belongs to — 和語 native,
 *  漢語 Sino-Japanese, 外来語 loanword, or a 混種語 hybrid of layers. */
export type WordStratum = "wago" | "kango" | "gairaigo" | "hybrid";

/** The linguistic processes a daily word can illustrate — the closed set
 *  shared/word-labels.ts labels and explains (WORD_PROCESSES). */
export type WordProcess =
  | "compound"
  | "derivation"
  | "rendaku"
  | "wasei"
  | "borrowing"
  | "clipping"
  | "sound-change"
  | "meaning-shift"
  | "ateji"
  | "reread"
  | "unclear";

/** One building block of a word, as it is read in that word. */
export interface Morpheme {
  /** The morpheme as written in the word (kanji, kana, or both with okurigana). */
  text: string;
  /** Its surface reading inside this word, in hiragana (after rendaku etc.). */
  reading: string;
  /** The reading before rendaku/sokuon changed it, when it differs. */
  base?: string;
  /** A gloss — for a single kanji, one of its KANJIDIC2 meanings. */
  meaning: string;
  /** Set when the reading is not one of the kanji's dictionary readings
   *  (ateji, jukujikun, archaic forms), so the content test skips that check. */
  irregular?: boolean;
  /** Set when the source text gives no split of the word, so this part is one
   *  of the word's own kanji and `meaning` is KANJIDIC2's dictionary sense of
   *  that character (which the word does not always use) — not a Wiktionary gloss. */
  glossSource?: "kanjidic2";
}

/** An example sentence for a word, picked from the pinned Tatoeba export
 *  (data/reference/sentences/) by the rules in scripts/lib/example-sentences.mjs.
 *  Tatoeba's text, never rewritten. */
export interface WordExample {
  /** The Japanese sentence's Tatoeba number (tatoeba.org/sentences/show/<id>). */
  id: number;
  ja: string;
  /** An English translation of it. */
  en: string;
  /** The English sentence's Tatoeba number. */
  enId: number;
  /** The form of the word as it stands in `ja` (食べた for 食べる). */
  form: string;
  /** `ja` cut into parts that join back to it: `[text]` for plain text,
   *  `[kanji, reading]` where a reading is shown over the kanji. A reading is
   *  here only where the sources stand behind it (a contributor wrote it, or
   *  kuromoji, UniDic or Tatoeba's index agrees, and KANJIDIC2 or JMdict gives
   *  it; scripts/lib/furigana.mjs); left out when none was. */
  furigana?: SentencePart[];
}

/** A stretch of a sentence: plain text, or kanji with the reading to show over it. */
export type SentencePart = [text: string] | [text: string, reading: string];

/** One line of Wiktionary's Etymology section for this word's reading, quoted
 *  verbatim from the pinned snapshot in data/reference/etymology/. */
export interface WordSource {
  quote: string;
}

/** One Etymology section of the word's Wiktionary page that belongs to another
 *  reading of the same spelling (抱く だく next to いだく). */
export interface OtherReading {
  /** The readings the section declares (hiragana). */
  readings: string[];
  /** The section's lines, verbatim. */
  quotes: string[];
}

/** A word JMdict points at from a sense of an entry's word, as JMdict writes it:
 *  the spelling and, when JMdict names one, the reading. A kana-only word has
 *  just `term`. */
export interface WordReference {
  term: string;
  kana?: string;
}

/** One daily word — the unit of data/words/YYYY-MM.json, served by
 *  GET /api/daily-word.
 *
 *  Only `date`, `term` and `headline` are hand-written (data/word-plan/).
 *  Every other field is generated from sources by scripts/lib/word-entry.mjs
 *  (`pnpm data:words`): the pool/JMdict/KANJIDIC2 snapshots and the pinned
 *  Wiktionary text. test/content/ regenerates and compares, so a derived
 *  field can't be edited by hand or drift. */
export interface WordEntry {
  /** YYYY-MM-DD — the day this word is revealed (JST). */
  date: string;
  term: string;
  /** The word's full reading. */
  kana: string;
  /** Served meaning — identical to the pool's (JMdict-checked) meaning. */
  meaning: string;
  level: JlptLevel;
  /** JMdict's own part-of-speech tags for the sense the meaning came from,
   *  verbatim (e.g. "Ichidan verb", "transitive verb"). Empty only when JMdict
   *  has no entry for the word. */
  pos: string[];
  /** JMdict's priority codes for this spelling and reading, verbatim (ichi1,
   *  news1, gai1, nf05…); left out when JMdict tags neither. */
  priority?: string[];
  /** How JMdict says the word is used by speaker and setting (colloquial,
   *  polite (teineigo) language, slang…) for the sense the meaning came from,
   *  verbatim; left out when JMdict gives none. */
  register?: string[];
  /** The field JMdict puts that sense in (medicine, baseball…), verbatim; left
   *  out when JMdict gives none. */
  field?: string[];
  /** The dialect JMdict marks that sense with (Kansai-ben…), verbatim; left
   *  out when JMdict gives none. */
  dialect?: string[];
  /** The mora after which the pitch falls, as the pinned accent list gives it
   *  for this spelling and reading (0: it never falls, 1: after the first
   *  mora…); several when the list gives several. Left out when it has none. */
  pitch?: number[];
  /** What the accent list (`kanjium`) and UniDic (`unidic`) each give where both
   *  have an accent for this spelling and reading and do not give the same
   *  ones; the accents they share are in `pitch`, the rest are shown nowhere
   *  else. Left out when they agree, or UniDic has none. */
  pitchDisagreement?: { kanjium: number[]; unidic: number[] };
  /** The words JMdict gives as the opposite of the sense the meaning came from
   *  (`ant`), verbatim; left out when it gives none. */
  antonyms?: WordReference[];
  /** The words JMdict says to see for that sense (`xref`), verbatim; left out
   *  when it gives none. */
  seeAlso?: WordReference[];
  /** The layer of the vocabulary — present only when KANJIDIC2's readings
   *  (or the evidence) establish it; irregular spellings leave it out. */
  stratum?: WordStratum;
  processes: WordProcess[];
  /** The one hand-written line (data/word-plan/): a hook, not a claim. Left
   *  out for a word that has no origin to hook (nothing is written for it). */
  headline?: string;
  /** The word's parts, left to right — parsed from the Wiktionary lines, and
   *  present only when they literally spell the word and join to its reading.
   *  Empty when the source gives no clean breakdown. */
  morphemes: Morpheme[];
  /** What Wiktionary says about the word's origin, line by line, verbatim.
   *  Empty when the pinned dump has no Etymology section for the reading. */
  sources: WordSource[];
  /** What the same Wiktionary page says about the spelling's other readings,
   *  verbatim and kept apart from `sources`: nothing else in the entry is
   *  derived from it. Left out when the page has none or the entry has no
   *  origin. */
  otherReadings?: OtherReading[];
  /** Sentences that use the word, from Tatoeba; left out when the pinned export
   *  has none that qualifies. */
  examples?: WordExample[];
  /** Date of the Wiktionary dump the sources were quoted from (YYYY-MM-DD);
   *  left out with the sources. */
  wiktionaryDump?: string;
}

/** A pointer to an open day: its date and its word. */
export interface WordNeighbor {
  date: string;
  term: string;
}

/** What GET /api/daily-word returns: the entry. */
export interface DailyWordPayload {
  entry: WordEntry;
  /** Today's word had its day before: every word has opened, so they repeat. */
  repeated?: true;
}

// --- PARTS (the morpheme index) ---

/** An open word, as the parts pages list it. */
export interface PartWordRef {
  date: string;
  term: string;
  kana: string;
  meaning: string;
  stratum?: WordStratum;
}

/** One recurring-or-not morpheme in the index: how many open words show it as a part. */
export interface PartSummary {
  text: string;
  /** Open words whose "Taken apart" row contains it. */
  count: number;
  /** Its distinct surface readings, most-used first. */
  readings: string[];
}

/** What GET /api/parts returns: every morpheme seen in an open word. */
export interface PartsIndexPayload {
  parts: PartSummary[];
}

/** One open word's use of a morpheme. */
export interface PartUse extends Pick<
  Morpheme,
  "meaning" | "base" | "irregular"
> {
  /** The reading it has in this word. */
  reading: string;
  word: PartWordRef;
  /** Every part of that word, left to right — so the page can link to the others. */
  parts: string[];
}

/** What GET /api/part?text= returns. */
export interface PartDetail {
  text: string;
  /** Open words showing it as a part. */
  count: number;
  /** The uses grouped by the reading it has in each word, most-used reading first. */
  readings: { reading: string; uses: PartUse[] }[];
  /** Open words whose spelling contains it but that show no breakdown with it —
   *  listed for orientation only: nothing is claimed about its role there. */
  alsoIn: PartWordRef[];
}

// --- KANJI (KANJIDIC2 records of the characters the words are written with) ---

/** One kanji in the index: how many open words are written with it. */
export interface KanjiSummary {
  char: string;
  /** Open words whose spelling contains it. */
  count: number;
  /** KANJIDIC2's school grade (1–6, 8, 9 or 10), when it has one. */
  grade?: number;
  /** The shape in it the shape cards ask for; left out where it has none. */
  shape?: string;
}

/** What GET /api/kanji returns: every kanji an open word is written with. */
export interface KanjiIndexPayload {
  kanji: KanjiSummary[];
}

/** What GET /api/kanji-detail?char= returns: KANJIDIC2's record of one
 *  character and the open words written with it. */
export interface KanjiDetail {
  char: string;
  strokeCount: number;
  grade?: number;
  /** Rank by newspaper frequency among KANJIDIC2's 2,500 most used. */
  freq?: number;
  /** On'yomi, in katakana as KANJIDIC2 gives them. */
  on: string[];
  /** Kun'yomi as KANJIDIC2 gives them: a dot marks where okurigana begin. */
  kun: string[];
  meanings: string[];
  /** Open words whose spelling contains it, oldest first, each with its JLPT
   *  level so the page can group them. */
  count: number;
  words: KanjiWordRef[];
  /** Whether some open word shows it as a part, so /parts/<char> exists. */
  isPart: boolean;
  /** KanjiVG's strokes in the order they are drawn, as SVG path data on a
   *  109 by 109 square; left out where KanjiVG and KANJIDIC2 count the
   *  strokes differently. */
  strokes?: string[];
  /** The shapes KRADFILE lists the character as containing, in its order and
   *  notation; left out where it has none. */
  components?: KanjiComponent[];
  /** Other kanji of open words that share the most of its shapes, the closest
   *  first; left out where none shares one. */
  lookAlikes?: KanjiLookAlike[];
  /** The shape in it the shape cards ask for, and the open kanji
   *  closest to it without that shape; left out where it has none to ask. */
  shape?: { text: string; without: KanjiLookAlike[] };
}

/** A kanji that shares shapes with another, with what tells the two apart. */
export interface KanjiLookAlike {
  char: string;
  meanings: string[];
}

/** An open word written with a kanji, with its JLPT level. */
export interface KanjiWordRef extends PartWordRef {
  level: JlptLevel;
  /** Whether the word reads the kanji with an on'yomi or a kun'yomi: set only
   *  where one of the word's own parts is the kanji and its reading matches a
   *  KANJIDIC2 reading of one kind exactly; left out otherwise. */
  readingKind?: "on" | "kun";
}

/** One shape a kanji contains, and the other kanji of open words that contain it. */
export interface KanjiComponent {
  /** The shape as KRADFILE writes it (a kanji, or a stroke such as ノ). */
  text: string;
  /** Whether it is itself a kanji an open word is written with, so it has a page. */
  isKanji: boolean;
  /** Other kanji of open words with the same shape, most used first; a few only. */
  also: string[];
  /** How many other kanji of open words contain it, `also` being the first few. */
  alsoCount: number;
}

// --- EXPLORE (browse and filter) ---

/** An open word in a result list: enough to recognise it and link to its page. */
export interface WordSummary {
  date: string;
  term: string;
  kana: string;
  meaning: string;
  level: JlptLevel;
  stratum?: WordStratum;
  processes: WordProcess[];
  /** Other readings that open words of the same spelling have, if any: right
   *  answers too, so never offered as wrong. */
  alsoRead?: string[];
}

/** A coarse group of JMdict part-of-speech tags (see POS_GROUPS in
 *  shared/word-labels.ts). "unstated" is a word JMdict has no entry for. */
export type PosGroup =
  "noun" | "verb" | "adjective" | "adverb" | "affix" | "other" | "unstated";

/** How common JMdict says a word is, read from its priority codes: "common"
 *  when it carries one of the lists JMdict counts as common
 *  (COMMON_PRIORITY_CODES in shared/word-labels.ts), "less" when it carries only other codes (news2, ichi2,
 *  gai2, nf…), "unlisted" when it carries none. */
export type FrequencyGroup = "common" | "less" | "unlisted";

/** An accent pattern a word's entry shows (see PITCH_TYPES in
 *  app/utils/pitch.ts), or "unstated" for a word whose entry shows none. */
export type PitchKey = PitchType | "unstated";

/** How several choices in the same filter combine: "any" keeps a word that has
 *  at least one of them, "all" only a word that has every one. It matters for
 *  the filters a word can hold several values of (process, part of speech,
 *  accent pattern);
 *  a word has one level and one layer, so those always read "any". */
export type ExploreMatch = "any" | "all";

/** The order Explore lists its matches in (see EXPLORE_SORTS in shared/word-labels.ts). */
export type ExploreSort =
  "relevance" | "newest" | "oldest" | "easiest" | "reading";

/** The filters GET /api/explore accepts. Every one is optional; different
 *  filters narrow together, and several choices within one filter combine
 *  according to `match`. */
export interface ExploreFilters {
  /** Matches the term, the reading (katakana and hiragana alike) or the meaning. */
  q?: string;
  level?: JlptLevel[];
  /** "unstated" picks the words whose layer neither KANJIDIC2 nor the
   *  evidence establishes. */
  stratum?: StratumKey[];
  process?: WordProcess[];
  pos?: PosGroup[];
  frequency?: FrequencyGroup[];
  /** The patterns of the accents the entry shows; a word given several
   *  accents has each one's pattern. */
  pitch?: PitchKey[];
  /** A part's text, as in /parts/<text>. */
  part?: string;
  /** Defaults to "any". */
  match?: ExploreMatch;
  /** The order of the matches; not a filter. The default is "relevance" when
   *  there is search text and "newest" when there is none; the default is
   *  never kept here. */
  sort?: ExploreSort;
}

/** How many words a filter option would leave, given the other active filters. */
export interface FacetCount<T extends string> {
  value: T;
  count: number;
}

/** What GET /api/explore returns. */
export interface ExplorePayload {
  filters: ExploreFilters;
  /** Open words in all. */
  total: number;
  /** Open words matching every filter. */
  count: number;
  /** The matches in the `sort` order (newest first by default): all of them,
   *  or the first page of `count` when the request asked for a `limit`. */
  words: WordSummary[];
  facets: ExploreFacets;
}

/** Each facet counts the words matching every *other* filter that carry the
 *  option, so an option never shows a count it cannot deliver. */
export interface ExploreFacets {
  level: FacetCount<JlptLevel>[];
  stratum: FacetCount<StratumKey>[];
  process: FacetCount<WordProcess>[];
  pos: FacetCount<PosGroup>[];
  frequency: FacetCount<FrequencyGroup>[];
  pitch: FacetCount<PitchKey>[];
}

// --- PATTERNS (counts across words) ---

/** A layer, or "unstated" when neither KANJIDIC2 nor the evidence establishes one. */
export type StratumKey = WordStratum | "unstated";

export interface PatternCount<T extends string> {
  value: T;
  count: number;
}

/** A row of a breakdown: how many words, and how they split by layer. */
export interface PatternRow<T extends string> {
  value: T;
  count: number;
  byStratum: Record<StratumKey, number>;
}

/** Two processes that the same words carry, with a few of those words. */
export interface ProcessPair {
  a: WordProcess;
  b: WordProcess;
  count: number;
  examples: WordNeighbor[];
}

/** Three or more tags that the same words carry together: processes, and
 *  optionally the layer. `count` is the words carrying all of them (and
 *  possibly more). */
export interface TagCombination {
  stratum?: WordStratum;
  processes: WordProcess[];
  count: number;
  examples: WordNeighbor[];
}

/** One part whose reading changed inside the words that show it: the same
 *  `base → reading` seen in `count` words. */
export interface RendakuReading {
  /** The part as written (日, 仮名, 付く…). */
  part: string;
  /** Its reading on its own, and the reading it takes in these words. */
  base: string;
  reading: string;
  /** Whether it is the word's first part or a later one. */
  position: "first" | "later";
  /** Open words showing exactly this change. */
  count: number;
  /** A few of them. */
  examples: WordNeighbor[];
}

/** One sound change at the start of a reading (ひ → び), across every part
 *  that undergoes it. */
export interface RendakuSound {
  from: string;
  to: string;
  /** Open words in which a part's first kana changes this way. */
  count: number;
  readings: RendakuReading[];
}

/** The reading changes the entries record (a part's `base` differing from its
 *  `reading`), split by what changed. */
export interface RendakuPayload {
  /** Open words recording at least one change. */
  words: number;
  /** The first kana became its voiced counterpart (ひ → び, か → が). */
  voiced: RendakuSound[];
  /** The reading's last kana became っ (みつ → みっ). */
  sokuon: RendakuReading[];
  /** Any other recorded change — listed rather than dropped. */
  other: RendakuReading[];
}

/** How the accents the entries show split into patterns, for the words of one layer. */
export interface PitchByLayer {
  value: StratumKey;
  /** Open words in the layer that show a pitch accent. */
  words: number;
  /** Accents counted by pattern; a word that shows two accents counts in each. */
  accents: Record<PitchType, number>;
}

/** How long the open words of one JLPT level are. */
export interface LengthByLevel {
  value: JlptLevel;
  /** Open words of the level. */
  words: number;
  /** Mean number of morae in the word's reading, to one decimal. */
  meanMorae: number;
  /** Mean number of kanji in its spelling (a kana-only word has none), to one decimal. */
  meanKanji: number;
  /** Of the words, how many are written without any kanji. */
  kanaOnly: number;
}

/** One reading that several open words share, with each word's accents. */
export interface SoundAlikeGroup {
  /** The shared reading, in hiragana. */
  reading: string;
  /** The words read so, oldest first; `pitch` is left out where the word's
   *  entry shows no accent. */
  words: (WordNeighbor & { pitch?: number[] })[];
  /** Whether every word shows an accent and no two share one, so the pitch
   *  alone tells them apart. */
  toldApart: boolean;
}

/** The open words that share a reading with another spelling. */
export interface SoundAlikesPayload {
  /** Readings that two or more open words share. */
  readings: number;
  /** Open words with such a reading. */
  words: number;
  /** Of the readings, how many have an accent shown for every word. */
  withAccents: number;
  /** Of those, how many the pitch alone tells apart (`toldApart`). */
  toldApart: number;
  /** The readings with the most words, a few only. */
  groups: SoundAlikeGroup[];
}

/** What GET /api/patterns returns. */
export interface PatternsPayload {
  /** Open words counted. */
  total: number;
  /** Of those, how many show a "Taken apart" row. */
  withParts: number;
  /** Of those, how many show a part whose reading changed in the word (rendaku/sokuon). */
  withBase: number;
  strata: PatternCount<StratumKey>[];
  levels: PatternRow<JlptLevel>[];
  /** Most-used first. */
  processes: PatternRow<WordProcess>[];
  /** Most-shared first. */
  pairs: ProcessPair[];
  /** Most-shared first: sets of three or more tags (processes and layer)
   *  that turn up on the same words, beyond the pairs above. */
  combinations: TagCombination[];
  rendaku: RendakuPayload;
  /** The pitch accents the entries show, by the layer of the word. */
  pitch: PitchByLayer[];
  /** How long the words are, by JLPT level. */
  lengths: LengthByLevel[];
  /** The words that share a reading. */
  soundAlikes: SoundAlikesPayload;
}

// --- RELATED (more like this) ---

/** What an open word has in common with the entry it is offered beside. */
export interface RelatedShared {
  /** Parts both words' "Taken apart" rows show. */
  parts: string[];
  processes: WordProcess[];
  /** Set when both words are in the same layer. */
  stratum?: WordStratum;
}

export interface RelatedWord extends PartWordRef {
  shared: RelatedShared;
}

/** A word JMdict points at (see `WordReference`), with the open daily word it
 *  is when there is one, so the page can link it. A word that has not opened
 *  yet is never named by its day: only JMdict's own spelling is shown. */
export interface ResolvedReference extends WordReference {
  word?: PartWordRef;
}

/** An open word read exactly as the entry is, with the accents its own entry
 *  shows (left out where it shows none), so the page can set them side by side. */
export interface SoundAlike extends PartWordRef {
  pitch?: number[];
}

/** What GET /api/related returns: open words that resemble one entry, closest
 *  first, the words JMdict points its sense at and the open words that share
 *  its reading. */
export interface RelatedPayload {
  /** The entry they are related to. */
  date: string;
  words: RelatedWord[];
  antonyms: ResolvedReference[];
  seeAlso: ResolvedReference[];
  /** Open words with the same reading (katakana and hiragana alike) and
   *  another spelling, oldest first. */
  soundAlikes: SoundAlike[];
}

/** What a review card shows of a word. */
export interface ReviewWord {
  date: string;
  term: string;
  kana: string;
  meaning: string;
  level: JlptLevel;
  /** Other readings that open words of the same spelling have, if any: right
   *  answers too, so never offered as wrong. */
  alsoRead?: string[];
}

/** What a review card shows of a kanji. */
export type ReviewKanji = KanjiSummary &
  Pick<KanjiDetail, "strokeCount" | "on" | "kun" | "meanings"> & {
    /** Some open words written with it, those begun first; only on a card
     *  that is asked. */
    words?: ReviewWord[];
    /** The kanji it is most like; only on a card that is asked. */
    lookAlikes?: KanjiLookAlike[];
    /** An open word to leave it out of, and the look-alikes that do not fit
     *  there; only on a card that is asked. */
    gap?: { word: ReviewWord; without: KanjiLookAlike[] };
  };

/** A kana to review: the page holds its sound and mnemonic. */
export interface ReviewKana {
  kana: string;
}

export type ReviewItem = ReviewWord | ReviewKanji | ReviewKana;

/** A wrong choice picked for the right one, as an answer saves it. */
export interface SavedMixUp {
  /** The way the card asked (`WordSide`, `KanjiSide`, `KanaSide`). */
  side: string;
  right: string;
  wrong: string;
  /** What the wrong choice is the answer to. */
  of?: string;
}

/** What GET /api/review returns: today's reviews of one deck. */
export interface ReviewPayload {
  /** Cards asked before that are due, longest due first; when a set cannot hold
   *  them all, those that would fade most by tomorrow. */
  due: ReviewItem[];
  /** New cards, as many as the day still allows. */
  fresh: ReviewItem[];
  /** Every due card, when a session does not hold them all. */
  dueCount: number;
  /** The day's new cards that wait until the due ones fit in one set. */
  heldNew: number;
  /** How many new cards join today at the pace of the last days' answers. */
  newPerDay: number;
  /** How many cards a revision would hold (`?revise=1`). */
  weak: number;
  /** For each word dealt that has one, a sentence to leave it out of. */
  sentences: Record<string, WordExample>;
  /** For each due card that is not well known yet, by its id: the last mix-up
   *  for each way it was asked. */
  mixUps: Record<string, SavedMixUp[]>;
  /** Null while the database cannot count the days. */
  streak: Streak | null;
  /** Days until the next card is due, when one is waiting. */
  nextInDays?: number;
  /** Other cards of the deck, to draw wrong choices from. */
  others: ReviewItem[];
  /** How many cards the other decks have left today, due and new; left out
   *  while the database has no place for a deck. */
  elsewhere: Partial<Record<CardDeck, number>>;
}

/** What GET /api/review/progress returns: what the saved answers add up to. */
export interface ScriptCoverage {
  begun: number;
  known: number;
  open: number;
}

export interface KanaCoverage extends ScriptCoverage {
  /** The kana of open words that no begun word has, in kana order. */
  unseen: string[];
}

/** The answers of one day (Japan), and how many were known. */
export interface DayAnswers {
  date: string;
  answers: number;
  knew: number;
}

/** What the answers on one free deck add up to. */
export interface PracticeSummary {
  /** Distinct cards answered, and how many were known the last time. */
  cards: number;
  knewLast: number;
  answers: number;
  knew: number;
  /** The cards missed the last time, newest first; a word names its day. */
  missed: { text: string; date?: string }[];
}

/** What the reviews of the kanji or of the kana add up to. */
export interface DeckProgress {
  /** Cards begun, by how long they now stay away, of those in the deck. */
  begun: number;
  known: number;
  open: number;
  answers: number;
  days: DayAnswers[];
  /** Today and the days after it, each with the cards that come back. */
  due: { date: string; count: number }[];
  nextDue?: string;
  newLeft: number;
  recall: ProgressPayload["recall"];
  /** The cards forgotten most often, and the days each stays away now. */
  hard: { text: string; times: number; days: number }[];
}

/** What taking an answer back returns. */
export interface ReviewUndone {
  /** False when the answer stays: its card was answered again since. */
  undone: boolean;
}

/** What GET /api/review/practice returns, to the owner alone. */
export interface PracticeToday {
  /** Today in Japan, which the answers are of. */
  date: string;
  answers: number;
}

/** What saving an answer on a free flashcard returns. */
export interface PracticeSaved {
  saved: true;
  /** The day in Japan the answer counts for. */
  date: string;
}

export interface ProgressPayload {
  /** The words begun, by how long they now stay away. */
  words: { begun: number; learning: number; growing: number; known: number };
  /** Each level's words begun and well known, of those that have opened. */
  levels: { level: JlptLevel; begun: number; known: number; open: number }[];
  /** Distinct kanji appearing in begun/known words, of those in open words, and
   *  the same by school grade (`kanjiGradeGroup`), in teaching order. */
  kanji: ScriptCoverage & { grades: (ScriptCoverage & { group: number })[] };
  /** Distinct hiragana and katakana appearing in begun/known words, of open words. */
  kana: { hiragana: KanaCoverage; katakana: KanaCoverage };
  /** Every answer given, and the days with at least one. */
  answers: number;
  studiedDays: number;
  /** The last days up to today, each with its answers and how many were known. */
  days: DayAnswers[];
  /** Today and the days after it, each with the words that come back. */
  due: { date: string; count: number }[];
  /** The first day after today with a word due, however far off. */
  nextDue?: string;
  /** The new words the reviews still offer today. */
  newLeft: number;
  /** How many of the last words asked after their days away were remembered,
   *  which paces those days; null when the database cannot tell. */
  recall: Recall | null;
  /** The words forgotten most often, with how often, and the days each stays
   *  away now. */
  hard: { word: ReviewWord; times: number; days: number }[];
  /** The days in a row over every deck, the free flashcards included. */
  streak: Streak;
  /** The kanji's and the kana's own reviews; everything above is the words'.
   *  Null while the database has no place for them yet. */
  decks: Record<"kanji" | "kana", DeckProgress> | null;
  /** The answers on the free flashcards, apart from everything above; null
   *  while the database has no place for them yet. */
  practice: (Record<CardDeck, PracticeSummary> & { days: DayAnswers[] }) | null;
}

/** What POST /api/review returns. */
export interface ReviewSaved {
  /** The card answered: a word's day, a kanji or a kana. */
  card: string;
  /** It is asked once more today. */
  again: boolean;
}

// --- SITE THEME ---

/**
 * Closed set of seasonal design presets. Deliberately kept in lockstep with
 * the [data-season="..."] blocks actually defined in
 * app/assets/css/tailwind.css (see shared/seasons.ts SEASON_IDS) — a season
 * only belongs in this union once it has a matching CSS preset.
 */
export type SeasonId =
  "spring" | "sakura" | "summer" | "autumn" | "christmas" | "winter";
