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
import { isRomaji, toHiragana } from "wanakana";
import { katakanaToHiragana } from "./japanese";
import { pitchTypesOf } from "../app/utils/pitch";
import { PITCH_KEY_IDS } from "./explore-query";
import { JLPT_LEVELS } from "./jlpt";
import {
  DEFAULT_EXPLORE_SORT,
  FREQUENCY_IDS,
  POS_GROUP_IDS,
  STRATUM_KEYS,
  WORD_PROCESSES,
  WORD_STRATA,
  frequencyOf,
  posGroupsOf,
} from "./word-labels";
import { openWords, todayJst } from "./words";

export { STRATUM_KEYS };
export const STRATUM_IDS = Object.keys(WORD_STRATA) as WordStratum[];
export const PROCESS_IDS = Object.keys(WORD_PROCESSES) as WordProcess[];

/** Lower-case, with katakana folded to hiragana, so ラジオ is found by らじお. */
export function foldForSearch(text: string): string {
  return katakanaToHiragana(text.normalize("NFKC").toLowerCase()).trim();
}

/** What a search looks for: the folded text, and, when the text is romaji
 *  (`taberu`), the kana it reads as (`たべる`), which is matched against the
 *  reading only, so a romaji search finds a word by how it is read without
 *  matching kana inside an English meaning. */
export interface Search {
  text: string;
  reading?: string;
}

export function searchFor(raw: string): Search {
  const text = foldForSearch(raw);
  if (!text || !isRomaji(text)) return { text };
  const reading = toHiragana(text);
  // Only a reading that came out as kana whole is a reading: `x` or `tea.`
  // leaves letters or marks behind, and then only the text itself is searched.
  return /^[\p{sc=Hiragana}ー]+$/u.test(reading) ? { text, reading } : { text };
}

/** The folded term, reading and meaning of one entry. Entries are immutable
 *  module data and folding depends on nothing else, so each is folded once. */
interface FoldedFields {
  term: string;
  kana: string;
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

const foldedFieldsOf = memoOnEntry<FoldedFields>((e) => ({
  term: foldForSearch(e.term),
  kana: foldForSearch(e.kana),
  meaning: foldForSearch(e.meaning),
}));

const summaryOf = (e: WordEntry): WordSummary => ({
  date: e.date,
  term: e.term,
  kana: e.kana,
  meaning: e.meaning,
  level: e.level,
  stratum: e.stratum,
  processes: e.processes,
  hasParts: e.morphemes.length > 0,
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
function textMatches(e: WordEntry, q: Search): boolean {
  if (!q.text) return true;
  const folded = foldedFieldsOf(e);
  return (
    [folded.term, folded.kana, folded.meaning].some((h) =>
      h.includes(q.text),
    ) ||
    (q.reading !== undefined && folded.kana.includes(q.reading))
  );
}

/** Each filter's verdict on one entry. A word has one level, one layer and one
 *  frequency group, so those read "any" whatever `match` says: "all" of two
 *  levels could never match. */
function gatesOf(
  e: WordEntry,
  labels: Labels,
  f: ExploreFilters,
  q: Search,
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

/** The order each sort puts the matches in. "Newest" and "oldest" go by date;
 *  the others break their ties by date, oldest first. */
const SORTS: Record<ExploreSort, (a: WordEntry, b: WordEntry) => number> = {
  newest: (a, b) => b.date.localeCompare(a.date) || byText(a, b),
  oldest: byDateAsc,
  easiest: (a, b) =>
    JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level) ||
    byDateAsc(a, b),
  reading: (a, b) =>
    JA.compare(hiraganaKanaOf(a), hiraganaKanaOf(b)) || byDateAsc(a, b),
};

/** The open words matching every filter, in the order `filters.sort` gives
 *  (newest first by default), with each facet's counts. The matches are sorted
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
  const q = searchFor(filters.q ?? "");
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
    words: [...matches]
      .sort(SORTS[filters.sort ?? DEFAULT_EXPLORE_SORT])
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
  return exploreEntries(openWords(today), filters, limit, offset);
}
