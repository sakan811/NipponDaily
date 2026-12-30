/**
 * Browse-and-filter over the open words: the same entries the parts index and
 * the daily word read, narrowed by search text, level, layer, process, part of
 * speech, how common, accent pattern or part. Several choices in one filter combine as "any" or "all".
 * Nothing here is a claim of its own — it selects and counts fields the
 * entries already carry.
 *
 * Server and tests only, like shared/words.ts: every function takes `today`
 * and reads open days, so an upcoming word is never matched or counted.
 */
import type {
  ExploreFilters,
  ExplorePayload,
  ExploreSort,
  FacetCount,
  FrequencyGroup,
  JlptLevel,
  PitchKey,
  PosGroup,
  StratumKey,
  WordEntry,
  WordProcess,
  WordStratum,
  WordSummary,
} from "~~/types/index";
import { katakanaToHiragana } from "./japanese";
import {
  foldForSearch,
  readsAs,
  searchFor,
  soundOf,
  type Search,
} from "./search-text";
import { pitchTypesOf } from "../app/utils/pitch";
import { PITCH_KEY_IDS } from "./explore-query";
import { JLPT_LEVELS } from "./jlpt";
import {
  FREQUENCY_IDS,
  POS_GROUP_IDS,
  STRATUM_KEYS,
  WORD_PROCESSES,
  WORD_STRATA,
  effectiveSort,
  frequencyOf,
  posGroupsOf,
} from "./word-labels";
import { openWords, otherReadings, todayJst } from "./words";

export { STRATUM_KEYS, foldForSearch, searchFor };
export type { Search };
export const STRATUM_IDS = Object.keys(WORD_STRATA) as WordStratum[];
export const PROCESS_IDS = Object.keys(WORD_PROCESSES) as WordProcess[];

/** What the reader typed as a whole, and, when it has several words (split on
 *  any space, full-width included), each word as a search of its own. An entry
 *  matches when the whole text is in it, or when every word is somewhere in it,
 *  so "水 道" finds 水道 and "water well" still finds "water well". */
export interface Query {
  whole: Search;
  words: Search[];
}

export function queryFor(raw: string): Query {
  const whole = searchFor(raw);
  // A mark on its own (a dash between two words) or around a word asks for
  // nothing. A dash after a letter stays: in romaji it is the long mark.
  const parts = whole.text
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}-]+$/gu, ""))
    .filter(Boolean);
  if (parts.length === 1) return { whole: searchFor(parts[0]!), words: [] };
  return { whole, words: parts.map(searchFor) };
}

/** The folded term, reading and meaning of one entry. Entries are immutable
 *  module data and folding depends on nothing else, so each is folded once. */
interface FoldedFields {
  term: string;
  kana: string;
  /** The reading as a romaji search is matched against it. */
  sound: string;
  meaning: string;
}

/** Computes a value from one entry once, and remembers it on the entry object. */
function memoOnEntry<T>(compute: (e: WordEntry) => T): (e: WordEntry) => T {
  const cache = new WeakMap<WordEntry, T>();
  return (e) => {
    let value = cache.get(e);
    if (value === undefined) {
      value = compute(e);
      cache.set(e, value);
    }
    return value;
  };
}

/** A spelling or reading without the wave where another word goes (～日), which
 *  `queryFor` drops from what is typed too. */
const unwaved = (text: string): string =>
  foldForSearch(text).replace(/^[~〜]+|[~〜]+$/g, "");

const foldedFieldsOf = memoOnEntry<FoldedFields>((e) => ({
  term: unwaved(e.term),
  kana: unwaved(e.kana),
  sound: soundOf(unwaved(e.kana)),
  meaning: foldForSearch(e.meaning),
}));

/** The folded senses of an entry's meaning, which JMdict-style glosses list
 *  separated by commas or semicolons. */
const sensesOf = memoOnEntry<string[]>((e) =>
  e.meaning
    .split(/[,;]/)
    .map(foldForSearch)
    .filter(Boolean)
    // A verb's gloss is "to go": typing "go" names it whole too.
    .flatMap((s) => (s.startsWith("to ") ? [s, s.slice(3)] : [s])),
);

/** The meaning as words, each with a space before it, so " eat" is found at the
 *  start of a word and not inside "death". */
const meaningWordsOf = memoOnEntry<string>(
  (e) => ` ${wordsOnly(foldForSearch(e.meaning))}`,
);

/** The text with every run of punctuation as one space. */
const wordsOnly = (text: string): string =>
  text.replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const summaryOf = (e: WordEntry): WordSummary => ({
  date: e.date,
  term: e.term,
  kana: e.kana,
  meaning: e.meaning,
  level: e.level,
  stratum: e.stratum,
  processes: e.processes,
});

/** The filters that narrow Explore: the six facets, and the part and text. */
type Facet = "level" | "stratum" | "process" | "pos" | "frequency" | "pitch";
type Gate = Facet | "part" | "text";
const GATES: readonly Gate[] = [
  "level",
  "stratum",
  "process",
  "pos",
  "frequency",
  "pitch",
  "part",
  "text",
];

const strataOf = (e: WordEntry): StratumKey[] => [e.stratum ?? "unstated"];

const frequencyGroupOf = (e: WordEntry): FrequencyGroup[] => [
  frequencyOf(e.priority),
];

/** The patterns of the accents an entry shows, each once; "unstated" when it
 *  shows none. */
const pitchKeysOf = (e: WordEntry): PitchKey[] =>
  e.pitch?.length ? [...new Set(pitchTypesOf(e.kana, e.pitch))] : ["unstated"];

/** The labels an entry carries for each facet. Like the folded fields, they
 *  depend on the entry alone, so each entry's are computed once. */
type Labels = Record<Facet, readonly string[]>;

const labelsOf = memoOnEntry<Labels>((e) => ({
  level: [e.level],
  stratum: strataOf(e),
  process: e.processes,
  pos: posGroupsOf(e.pos),
  frequency: frequencyGroupOf(e),
  pitch: pitchKeysOf(e),
}));

/** Whether `have` satisfies the choices: any one of them, or every one. */
const satisfies = (
  chosen: readonly string[] | undefined,
  have: readonly string[],
  match: "any" | "all",
): boolean =>
  !chosen?.length ||
  (match === "all"
    ? chosen.every((c) => have.includes(c))
    : chosen.some((c) => have.includes(c)));

/** Whether the folded text, or the reading a romaji search reads as, is in the entry. */
function fieldMatches(e: WordEntry, q: Search): boolean {
  const folded = foldedFieldsOf(e);
  return (
    [folded.term, folded.kana, folded.meaning].some((h) =>
      h.includes(q.text),
    ) || readsAs(q, (kana) => folded.sound.includes(kana))
  );
}

/** Whether one word of several is in the entry. A Latin one must start a word of
 *  the meaning: "to eat" is not "conception to death". Japanese has no spaces to
 *  start a word at, so it may be anywhere, as in a search of one word. */
function wordMatches(e: WordEntry, q: Search): boolean {
  if (!/^[a-z]/.test(q.text)) return fieldMatches(e, q);
  const { term, kana, sound } = foldedFieldsOf(e);
  return (
    term.includes(q.text) ||
    kana.includes(q.text) ||
    meaningWordsOf(e).includes(` ${wordsOnly(q.text)}`) ||
    readsAs(q, (kana) => sound.includes(kana))
  );
}

/** Whether the entry holds the whole text, or every word of it. */
function textMatches(e: WordEntry, q: Query): boolean {
  if (!q.whole.text) return true;
  return (
    fieldMatches(e, q.whole) ||
    (q.words.length > 0 && q.words.every((w) => wordMatches(e, w)))
  );
}

/** Each filter's verdict on one entry. A word has one level, one layer and one
 *  frequency group, so those read "any" whatever `match` says: "all" of two
 *  levels could never match. */
function gatesOf(
  e: WordEntry,
  labels: Labels,
  f: ExploreFilters,
  q: Query,
): Record<Gate, boolean> {
  const match = f.match ?? "any";
  return {
    level: satisfies(f.level, labels.level, "any"),
    stratum: satisfies(f.stratum, labels.stratum, "any"),
    process: satisfies(f.process, labels.process, match),
    pos: satisfies(f.pos, labels.pos, match),
    frequency: satisfies(f.frequency, labels.frequency, "any"),
    pitch: satisfies(f.pitch, labels.pitch, match),
    part: !f.part || e.morphemes.some((m) => m.text === f.part),
    text: textMatches(e, q),
  };
}

/** One Japanese collator for every sort, built once: `localeCompare(x, "ja")`
 *  per comparison would build one each time. */
const JA = new Intl.Collator("ja");

/** The last tie-break of every order, so two entries never compare equal and
 *  the list does not depend on the order the entries came in. */
const byText = (a: WordEntry, b: WordEntry): number =>
  JA.compare(a.term, b.term) ||
  JA.compare(a.kana, b.kana) ||
  a.meaning.localeCompare(b.meaning);

const byDateAsc = (a: WordEntry, b: WordEntry): number =>
  a.date.localeCompare(b.date) || byText(a, b);

/** The reading in hiragana, converted once per entry for the reading sort. */
const hiraganaKanaOf = memoOnEntry<string>((e) => katakanaToHiragana(e.kana));

/** How well a search fits an entry, 0 the best: the text is the whole spelling,
 *  reading or one whole sense (0); starts one of them (1); is a whole word of
 *  the meaning (2); is somewhere inside (3). A romaji search is also read as
 *  kana against the reading. Nothing but the entry's own fields is consulted. */
function fitOf(e: WordEntry, s: Search): number {
  const f = foldedFieldsOf(e);
  const t = s.text;
  if (
    f.term === t ||
    f.kana === t ||
    readsAs(s, (kana) => f.sound === kana) ||
    sensesOf(e).includes(t)
  )
    return 0;
  if (
    f.term.startsWith(t) ||
    f.kana.startsWith(t) ||
    readsAs(s, (kana) => f.sound.startsWith(kana)) ||
    f.meaning.startsWith(t)
  )
    return 1;
  if (
    new RegExp(
      `(^|[^\\p{L}\\p{N}])${escapeRegExp(t)}($|[^\\p{L}\\p{N}])`,
      "u",
    ).test(f.meaning)
  )
    return 2;
  return 3;
}

const escapeRegExp = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The fit of an entry that matched `q`: the whole text's, or, when only its
 *  words matched one by one, the worst of theirs after every whole-text fit. */
function relevanceOf(e: WordEntry, q: Query): number {
  if (fieldMatches(e, q.whole)) return fitOf(e, q.whole);
  return 4 + Math.max(...q.words.map((w) => fitOf(e, w)));
}

/** JMdict's frequency band (nf01 the most used, nf48 the least), 49 when none. */
const bandOf = memoOnEntry<number>((e) => {
  const bands = (e.priority ?? [])
    .map((p) => /^nf(\d+)$/.exec(p))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => Number(m[1]));
  return bands.length ? Math.min(...bands) : 49;
});

const FREQUENCY_ORDER: Record<FrequencyGroup, number> = {
  common: 0,
  less: 1,
  unlisted: 2,
};

const frequencyOrderOf = memoOnEntry<number>(
  (e) => FREQUENCY_ORDER[frequencyOf(e.priority)],
);

/** The commoner word first, as JMdict's codes tell it. */
export const byFrequency = (a: WordEntry, b: WordEntry): number =>
  frequencyOrderOf(a) - frequencyOrderOf(b) || bandOf(a) - bandOf(b);

/** Within a fit: the commoner word, then the easier level, then the oldest. */
const byCommonness = (a: WordEntry, b: WordEntry): number =>
  byFrequency(a, b) ||
  JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level) ||
  byDateAsc(a, b);

/** The matches best fit first. Each fit is worked out once, not per comparison. */
function byRelevance(matches: readonly WordEntry[], q: Query): WordEntry[] {
  const fit = new Map(matches.map((e) => [e, relevanceOf(e, q)]));
  return [...matches].sort(
    (a, b) => fit.get(a)! - fit.get(b)! || byCommonness(a, b),
  );
}

/** The order each sort puts the matches in. "Newest" and "oldest" go by date;
 *  the others break their ties by date, oldest first. */
const SORTS: Record<
  Exclude<ExploreSort, "relevance">,
  (a: WordEntry, b: WordEntry) => number
> = {
  newest: (a, b) => b.date.localeCompare(a.date) || byText(a, b),
  oldest: byDateAsc,
  easiest: (a, b) =>
    JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level) ||
    byDateAsc(a, b),
  reading: (a, b) =>
    JA.compare(hiraganaKanaOf(a), hiraganaKanaOf(b)) || byDateAsc(a, b),
};

/** The matches in the order the filters ask for; "best match" needs the text,
 *  so it falls back to newest first when there is none. */
function ordered(
  matches: readonly WordEntry[],
  filters: ExploreFilters,
  q: Query,
): WordEntry[] {
  const sort = effectiveSort(filters);
  if (sort === "relevance")
    return q.whole.text
      ? byRelevance(matches, q)
      : [...matches].sort(SORTS.newest);
  return [...matches].sort(SORTS[sort]);
}

/** The open words matching every filter, in the order `filters.sort` gives
 *  (best match when there is search text, else newest first), with each facet's counts. The matches are sorted
 *  before `limit` keeps the first that many in `words`; `count` still says how
 *  many matched. `offset` skips that many of the sorted matches first, so a
 *  list can be read in sets. `open` is the entries to search: the caller keeps
 *  only the days that have opened. */
export function exploreEntries(
  open: readonly WordEntry[],
  filters: ExploreFilters = {},
  limit: number = Infinity,
  offset: number = 0,
): ExplorePayload {
  const q = queryFor(filters.q ?? "");
  // One pass over the entries answers every count: a facet's pool is the
  // entries that pass every gate but its own. A row failing no gate is a match
  // and counts toward every facet; a row failing exactly one counts toward
  // that gate's facet only (if it is one); a row failing more counts nowhere.
  const matches: WordEntry[] = [];
  const counts: Record<Facet, Map<string, number>> = {
    level: new Map(),
    stratum: new Map(),
    process: new Map(),
    pos: new Map(),
    frequency: new Map(),
    pitch: new Map(),
  };
  const FACETS = Object.keys(counts) as Facet[];
  const tally = (key: Facet, labels: Labels) => {
    for (const value of labels[key])
      counts[key].set(value, (counts[key].get(value) ?? 0) + 1);
  };
  for (const entry of open) {
    const labels = labelsOf(entry);
    const gates = gatesOf(entry, labels, filters, q);
    let failed: Gate | undefined;
    let failures = 0;
    for (const g of GATES) {
      if (gates[g]) continue;
      failed = g;
      if (++failures > 1) break;
    }
    if (failures === 0) {
      matches.push(entry);
      for (const key of FACETS) tally(key, labels);
    } else if (failures === 1 && failed && failed in counts) {
      tally(failed as Facet, labels);
    }
  }
  const facet = <T extends string>(
    values: readonly T[],
    key: Facet,
  ): FacetCount<T>[] =>
    values.map((value) => ({ value, count: counts[key].get(value) ?? 0 }));

  return {
    filters,
    total: open.length,
    count: matches.length,
    words: ordered(matches, filters, q)
      .slice(offset, offset + limit)
      .map(summaryOf),
    facets: {
      level: facet<JlptLevel>(JLPT_LEVELS, "level"),
      stratum: facet<StratumKey>(STRATUM_KEYS, "stratum"),
      process: facet<WordProcess>(PROCESS_IDS, "process"),
      pos: facet<PosGroup>(POS_GROUP_IDS, "pos"),
      frequency: facet<FrequencyGroup>(FREQUENCY_IDS, "frequency"),
      pitch: facet<PitchKey>(PITCH_KEY_IDS as PitchKey[], "pitch"),
    },
  };
}

/** The open words matching every filter on `today` (see exploreEntries). */
export function exploreWords(
  filters: ExploreFilters = {},
  today: string = todayJst(),
  limit: number = Infinity,
  offset: number = 0,
): ExplorePayload {
  const found = exploreEntries(openWords(today), filters, limit, offset);
  return {
    ...found,
    words: found.words.map((w) => ({ ...w, ...otherReadings(w, today) })),
  };
}
