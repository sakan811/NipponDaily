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
  // "Best match" with no text to match has nothing to rank by: newest first.
  // With text, the reference below ranks instead (see `relevanceOrder`).
  relevance: (a, b) => b.date.localeCompare(a.date) || textOrder(a, b),
};

const FREQ_RANK = { common: 0, less: 1, unlisted: 2 } as const;
/** Best match, written again plainly: a fit (0 exact, 1 begins, 2 whole word of
 *  the meaning, 3 contains), the fit of the whole text or else 4 + the worst of
 *  its words, then commoner, lower nf band, easier level, oldest, text. */
function relevanceOrder(
  q: { text: string; reading?: string },
  words: { text: string; reading?: string }[],
): (a: WordEntry, b: WordEntry) => number {
  const fitOf = (e: WordEntry, s: { text: string; reading?: string }) => {
    // The wave of ～日 is no part of what is matched.
    const bare = (text: string) => fold(text).replace(/^[~〜]+|[~〜]+$/g, "");
    const term = bare(e.term);
    const kana = bare(e.kana);
    const meaning = fold(e.meaning);
    const senses = e.meaning
      .split(/[,;]/)
      .map(fold)
      .filter((x) => x)
      .flatMap((x) => (x.startsWith("to ") ? [x, x.slice(3)] : [x]));
    const needles = s.reading ? [s.text, s.reading] : [s.text];
    if (
      [term, kana, ...senses].includes(s.text) ||
      (s.reading !== undefined && kana === s.reading)
    )
      return 0;
    if (
      needles.some((n) => term.startsWith(n) || kana.startsWith(n)) ||
      meaning.startsWith(s.text)
    )
      return 1;
    const pad = ` ${meaning.replace(/[^\p{L}\p{N}]/gu, " ")} `;
    if (pad.includes(` ${s.text} `)) return 2;
    return 3;
  };
  const containsText = (e: WordEntry, s: { text: string; reading?: string }) =>
    [e.term, e.kana, e.meaning].some((x) => fold(x).includes(s.text)) ||
    (s.reading !== undefined && fold(e.kana).includes(s.reading));
  const fit = (e: WordEntry) =>
    containsText(e, q)
      ? fitOf(e, q)
      : 4 + Math.max(...words.map((w) => fitOf(e, w)));
  const band = (e: WordEntry) => {
    const n = (e.priority ?? [])
      .map((p) => /^nf(\d+)$/.exec(p)?.[1])
      .filter((x): x is string => x !== undefined)
      .map(Number);
    return n.length ? Math.min(...n) : 49;
  };
  return (a, b) =>
    fit(a) - fit(b) ||
    FREQ_RANK[frequencyOf(a.priority)] - FREQ_RANK[frequencyOf(b.priority)] ||
    band(a) - band(b) ||
    JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level) ||
    a.date.localeCompare(b.date) ||
    textOrder(a, b);
}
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
  const typed = searchFor(filters.q ?? "");
  // A text of several words (split at any space) is also matched word by word;
  // marks around a word ask for nothing.
  const parts = typed.text
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}-]+$/gu, ""))
    .filter((w) => w);
  const q = parts.length === 1 ? searchFor(parts[0]!) : typed;
  const words = parts.length > 1 ? parts.map(searchFor) : [];
  const hasText = (e: WordEntry, s: { text: string; reading?: string }) =>
    [e.term, e.kana, e.meaning].map(fold).some((h) => h.includes(s.text)) ||
    (s.reading !== undefined && fold(e.kana).includes(s.reading));

  // One Latin word of several must start a word of the meaning.
  const hasWord = (e: WordEntry, s: { text: string; reading?: string }) =>
    /^[a-z]/.test(s.text)
      ? [e.term, e.kana].map(fold).some((h) => h.includes(s.text)) ||
        fold(e.meaning)
          .split(/[^\p{L}\p{N}]+/u)
          .some((m) => m.startsWith(s.text)) ||
        (s.reading !== undefined && fold(e.kana).includes(s.reading))
      : hasText(e, s);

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
      const found =
        hasText(e, q) ||
        (words.length > 0 && words.every((w) => hasWord(e, w)));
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
    // The order the filters ask for (best match with text, else newest first),
    // one total order, so the answer does not depend on the order the entries
    // came in.
    words: [...matches]
      .sort(
        (filters.sort ?? (q.text ? "relevance" : "newest")) === "relevance" &&
          q.text
          ? relevanceOrder(q, words)
          : REFERENCE_ORDER[filters.sort ?? "newest"],
      )
      .slice(0, limit)
      .map((e) => ({
        date: e.date,
        term: e.term,
        kana: e.kana,
        meaning: e.meaning,
        level: e.level,
        stratum: e.stratum,
        processes: e.processes,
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

/** What `exploreWords` adds to its page: the other readings of a spelling. */
const withReadings = (
  open: readonly WordEntry[],
  found: ExplorePayload,
): ExplorePayload => ({
  ...found,
  words: found.words.map((w) => {
    const alsoRead = twinsOf(open)
      .get(w.term)!
      .filter((kana) => kana !== w.kana);
    return alsoRead.length ? { ...w, alsoRead } : w;
  }),
});
const twinsOf = (() => {
  const made = new Map<number, Map<string, string[]>>();
  return (open: readonly WordEntry[]) => {
    const known = made.get(open.length);
    if (known) return known;
    const twins = new Map<string, string[]>();
    for (const { term, kana } of open)
      twins.set(term, [...(twins.get(term) ?? []), kana]);
    made.set(open.length, twins);
    return twins;
  };
})();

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
  "water well",
  "to eat",
  "go",
  "水 道",
  "た　べ",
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

// The grid is days x queries x filters x limits, about two thousand calls each
// checked against a reference that rebuilds every pool: most of this suite's
// time. A run takes every STRIDE-th call, the same ones each time, which still
// reaches every query and every filter; CI and `TEST_FULL=1` take them all.
const FULL = Boolean(process.env.CI || process.env.TEST_FULL);
const STRIDE = FULL ? 1 : 5;

describe("exploreWords matches the uncached reference byte for byte", () => {
  it("across a spread of queries, filters, days and limits", () => {
    let call = 0;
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
            if (call++ % STRIDE !== 0) continue;
            same(
              exploreWords(filters, today, limit),
              withReadings(entries, referenceExplore(entries, filters, limit)),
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
    same(
      first,
      withReadings(open(TODAY), referenceExplore(open(TODAY), filters)),
    );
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
