import { describe, it, expect } from "vitest";
import {
  PROCESS_IDS,
  STRATUM_KEYS,
  exploreEntries,
  exploreWords,
  foldForSearch,
  searchFor,
} from "~~/shared/explore";
import type {
  ExploreFilters,
  ExplorePayload,
  ExploreSort,
  PitchKey,
  WordEntry,
} from "~~/types/index";
import { PITCH_KEY_IDS } from "~~/shared/explore-query";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  EXPLORE_SORT_IDS,
  FREQUENCY_IDS,
  POS_GROUP_IDS,
  frequencyOf,
  posGroupsOf,
} from "~~/shared/word-labels";
import { pitchTypesOf } from "~/app/utils/pitch";
import { WORD_ENTRIES } from "~~/shared/words";

/** The sort orders, written out again for the reference (the same total order
 *  as the code: each tie is broken by term, kana and meaning). */
const REFERENCE_ORDER: Record<
  ExploreSort,
  (a: WordEntry, b: WordEntry) => number
> = {
  newest: (a, b) => b.date.localeCompare(a.date) || textOrder(a, b),
  oldest: (a, b) => a.date.localeCompare(b.date) || textOrder(a, b),
  easiest: (a, b) =>
    JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level) ||
    a.date.localeCompare(b.date) ||
    textOrder(a, b),
  reading: (a, b) =>
    JA.compare(hiraKana(a.kana), hiraKana(b.kana)) ||
    a.date.localeCompare(b.date) ||
    textOrder(a, b),
};
// One collator, built once: `localeCompare(x, "ja")` makes one on every call,
// and the reference sorts thousands of times. Same order, a fraction of the time.
const JA = new Intl.Collator("ja");
const DEFAULT = new Intl.Collator();
function textOrder(a: WordEntry, b: WordEntry): number {
  return (
    JA.compare(a.term, b.term) ||
    JA.compare(a.kana, b.kana) ||
    DEFAULT.compare(a.meaning, b.meaning)
  );
}
/** Cache a pure per-entry function: the reference asks again for every entry
 *  in every pool (seven passes a call), which is where its time went. */
function memo<T>(fn: (e: WordEntry) => T): (e: WordEntry) => T {
  const seen = new WeakMap<WordEntry, T>();
  return (e) => {
    if (!seen.has(e)) seen.set(e, fn(e));
    return seen.get(e) as T;
  };
}
// Folding is pure; the reference calls it for every entry in every pool.
const folded = new Map<string, string>();
const fold = (s: string) => {
  let f = folded.get(s);
  if (f === undefined) folded.set(s, (f = foldForSearch(s)));
  return f;
};
const posOf = memo((e: WordEntry) => posGroupsOf(e.pos));
const pitchKeysOf = memo((e: WordEntry) =>
  e.pitch?.length ? [...new Set(pitchTypesOf(e.kana, e.pitch))] : ["unstated"],
);
const hiraKana = (s: string) =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** The uncached search, with the current sort order: every entry folded and
 *  every facet pool rebuilt on each call. The new code must return exactly
 *  what this returns. */
function referenceExplore(
  open: readonly WordEntry[],
  filters: ExploreFilters = {},
  limit: number = Infinity,
): ExplorePayload {
  type Facet = "level" | "stratum" | "process" | "pos" | "frequency" | "pitch";
  const strataOf = (e: WordEntry) => [e.stratum ?? "unstated"];
  const frequencyGroupOf = (e: WordEntry) => [frequencyOf(e.priority)];
  const satisfies = (
    chosen: readonly string[] | undefined,
    have: readonly string[],
    match: "any" | "all",
  ): boolean =>
    !chosen?.length ||
    (match === "all"
      ? chosen.every((c) => have.includes(c))
      : chosen.some((c) => have.includes(c)));
  const q = searchFor(filters.q ?? "");

  function passes(e: WordEntry, skip?: Facet): boolean {
    const match = filters.match ?? "any";
    if (skip !== "level" && !satisfies(filters.level, [e.level], "any"))
      return false;
    if (skip !== "stratum" && !satisfies(filters.stratum, strataOf(e), "any"))
      return false;
    if (skip !== "process" && !satisfies(filters.process, e.processes, match))
      return false;
    if (skip !== "pos" && !satisfies(filters.pos, posOf(e), match))
      return false;
    if (
      skip !== "frequency" &&
      !satisfies(filters.frequency, frequencyGroupOf(e), "any")
    )
      return false;
    if (skip !== "pitch" && !satisfies(filters.pitch, pitchKeysOf(e), match))
      return false;
    if (filters.part && !e.morphemes.some((m) => m.text === filters.part))
      return false;
    if (q.text) {
      const haystack = [e.term, e.kana, e.meaning].map(fold);
      const found =
        haystack.some((h) => h.includes(q.text)) ||
        (q.reading !== undefined && fold(e.kana).includes(q.reading));
      if (!found) return false;
    }
    return true;
  }

  function facet<T extends string>(
    values: readonly T[],
    key: Facet,
    valuesOf: (e: WordEntry) => readonly string[],
  ) {
    const pool = open.filter((e) => passes(e, key));
    return values.map((value) => ({
      value,
      count: pool.filter((e) => valuesOf(e).includes(value)).length,
    }));
  }

  const matches = open.filter((e) => passes(e));
  return {
    filters,
    total: open.length,
    count: matches.length,
    // The order the filters ask for (newest first by default), one total order,
    // so the answer does not depend on the order the entries came in.
    words: [...matches]
      .sort(REFERENCE_ORDER[filters.sort ?? "newest"])
      .slice(0, limit)
      .map((e) => ({
        date: e.date,
        term: e.term,
        kana: e.kana,
        meaning: e.meaning,
        level: e.level,
        stratum: e.stratum,
        processes: e.processes,
        hasParts: e.morphemes.length > 0,
      })),
    facets: {
      level: facet(JLPT_LEVELS, "level", (e) => [e.level]),
      stratum: facet(STRATUM_KEYS, "stratum", strataOf),
      process: facet(PROCESS_IDS, "process", (e) => e.processes),
      pos: facet(POS_GROUP_IDS, "pos", posOf),
      frequency: facet(FREQUENCY_IDS, "frequency", frequencyGroupOf),
      pitch: facet(PITCH_KEY_IDS as PitchKey[], "pitch", pitchKeysOf),
    },
  } as ExplorePayload;
}

const TODAY = "2022-12-13";
const FIRST = WORD_ENTRIES[0]!.date;
const SECOND = WORD_ENTRIES[1]!.date;
const LAST = WORD_ENTRIES[WORD_ENTRIES.length - 1]!.date;
const open = (today: string) => WORD_ENTRIES.filter((e) => e.date <= today);
const same = (a: unknown, b: unknown) =>
  expect(JSON.stringify(a)).toBe(JSON.stringify(b));

const QUERIES = [
  "",
  "taberu",
  "TABERU",
  "たべ",
  "タベ",
  "ta",
  "食",
  "人",
  "tea",
  "tea.",
  "water",
  "ラジオ",
  "らじお",
  "zzz-no-such-word",
];
const FILTERS: ExploreFilters[] = [
  {},
  { level: ["N5"] },
  { level: ["N5", "N4"], match: "all" },
  { stratum: ["wago"] },
  { stratum: ["unstated"] },
  { process: ["rendaku"] },
  { process: ["rendaku", "compound"], match: "all" },
  { pos: ["verb"] },
  { pos: ["verb", "adjective"], match: "all" },
  { frequency: FREQUENCY_IDS.slice(0, 2) },
  { pitch: PITCH_KEY_IDS.slice(0, 2) as PitchKey[] },
  { part: "日" },
  { level: ["N5"], stratum: ["wago"], process: ["rendaku"] },
  ...EXPLORE_SORT_IDS.map((sort) => ({ sort })),
  { sort: "easiest", level: ["N5"] },
];

describe("exploreWords matches the uncached reference byte for byte", () => {
  it("across a spread of queries, filters, days and limits", () => {
    for (const today of [TODAY, SECOND, FIRST, LAST]) {
      const entries = open(today);
      for (const q of QUERIES) {
        for (const base of FILTERS) {
          const filters = { ...base, q };
          // The reference rebuilds every pool, so it is slow on the full list:
          // the limit is only varied on the first and last days.
          const limits =
            today === TODAY || today === LAST ? [Infinity, 5] : [Infinity];
          for (const limit of limits) {
            same(
              exploreWords(filters, today, limit),
              referenceExplore(entries, filters, limit),
            );
          }
        }
      }
    }
  }, 300_000);

  it("gives the same answer on a repeat call, with the cache warm", () => {
    const filters = { q: "taberu", level: ["N5"] };
    const first = exploreWords(filters, TODAY);
    same(exploreWords(filters, TODAY), first);
    same(first, referenceExplore(open(TODAY), filters));
  });
});

describe("the cache is keyed by entry and does not leak between entries", () => {
  const base =
    WORD_ENTRIES.find((e) => e.kana === "たべる") ?? WORD_ENTRIES[0]!;
  const eat = { ...base, term: "食べる", kana: "たべる", meaning: "to eat" };
  const water = { ...base, term: "水", kana: "みず", meaning: "water" };
  const radio = { ...base, term: "ラジオ", kana: "ラジオ", meaning: "radio" };

  it("finds each synthetic entry only by its own text", () => {
    const list = [eat, water];
    const byWater = exploreEntries(list, { q: "water" });
    expect(byWater.words.map((w) => w.term)).toEqual(["水"]);
    expect(byWater.count).toBe(1);
    same(byWater, referenceExplore(list, { q: "water" }));

    expect(
      exploreEntries(list, { q: "みず" }).words.map((w) => w.term),
    ).toEqual(["水"]);
    expect(
      exploreEntries(list, { q: "たべ" }).words.map((w) => w.term),
    ).toEqual(["食べる"]);
    // Searching again after the cache is warm changes nothing.
    expect(exploreEntries(list, { q: "water" }).count).toBe(1);
  });

  it("folds a new object with the same key fields afresh, not from the old one", () => {
    expect(exploreEntries([eat], { q: "らじお" }).count).toBe(0);
    // A new object, even one spread from `eat`, is folded from its own fields.
    const renamed = { ...eat, term: "ラジオ", kana: "らじお" };
    expect(exploreEntries([renamed], { q: "らじお" }).count).toBe(1);
    expect(exploreEntries([eat], { q: "らじお" }).count).toBe(0);
    same(
      exploreEntries([renamed, eat, radio], { q: "らじお" }),
      referenceExplore([renamed, eat, radio], { q: "らじお" }),
    );
  });

  it("labels each entry by its own fields across calls", () => {
    const list = [eat, water, radio];
    for (const filters of FILTERS) {
      same(exploreEntries(list, filters), referenceExplore(list, filters));
    }
    // Reversing the input changes nothing: the list is one total order.
    same(
      exploreEntries([...list].reverse(), { q: "" }),
      exploreEntries(list, { q: "" }),
    );
    same(
      exploreEntries([...list].reverse(), { q: "" }),
      referenceExplore([...list].reverse(), { q: "" }),
    );
  });
});
