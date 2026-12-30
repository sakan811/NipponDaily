import { describe, it, expect } from "vitest";
import {
  exploreEntries,
  exploreWords,
  foldForSearch,
  searchFor,
} from "~~/shared/explore";
import type { ExploreSort, WordEntry } from "~~/types/index";
import {
  EXPLORE_SORT_IDS,
  frequencyOf,
  posGroupsOf,
} from "~~/shared/word-labels";
import { EXPLORE_PAGE_SIZE } from "~~/shared/limits";
import { pitchTypesOf } from "~/app/utils/pitch";
import { WORD_ENTRIES } from "~~/shared/words";

const TODAY = "2022-12-13";
const open = WORD_ENTRIES.filter((e) => e.date <= TODAY);
const FIRST = WORD_ENTRIES[0]!.date;
const SECOND = WORD_ENTRIES[1]!.date;
const dayBefore = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);

describe("foldForSearch", () => {
  it("folds katakana to hiragana and lower-cases", () => {
    expect(foldForSearch("ラジオ")).toBe("らじお");
    expect(foldForSearch(" Telephone ")).toBe("telephone");
  });
});

describe("exploreWords", () => {
  it("with no filters returns every open word, newest first", () => {
    const result = exploreWords({}, TODAY);

    expect(result.total).toBe(open.length);
    expect(result.count).toBe(open.length);
    expect(result.words.map((w) => w.date)).toEqual(
      open.map((e) => e.date).reverse(),
    );
  });

  it("never returns or counts an upcoming word", () => {
    const result = exploreWords({}, SECOND);

    expect(result.words.map((w) => w.date)).toEqual([SECOND, FIRST]);
    expect(result.total).toBe(2);
    expect(result.facets.level.reduce((n, f) => n + f.count, 0)).toBe(2);
    expect(exploreWords({}, dayBefore(FIRST))).toMatchObject({
      total: 0,
      count: 0,
      words: [],
    });
  });

  it("filters by level, layer and process, and they narrow together", () => {
    const n5 = exploreWords({ level: ["N5"] }, TODAY);
    expect(n5.words.length).toBeGreaterThan(0);
    expect(n5.words.every((w) => w.level === "N5")).toBe(true);

    const native = exploreWords({ level: ["N5"], stratum: ["wago"] }, TODAY);
    expect(native.count).toBeLessThan(n5.count);
    expect(
      native.words.every((w) => w.level === "N5" && w.stratum === "wago"),
    ).toBe(true);

    const rendaku = exploreWords({ process: ["rendaku"] }, TODAY);
    expect(rendaku.words.every((w) => w.processes.includes("rendaku"))).toBe(
      true,
    );
    expect(rendaku.count).toBe(
      open.filter((e) => e.processes.includes("rendaku")).length,
    );
  });

  it("filters by the part a word is taken apart into", () => {
    const result = exploreWords({ part: "日" }, TODAY);

    expect(result.count).toBe(
      open.filter((e) => e.morphemes.some((m) => m.text === "日")).length,
    );
  });

  it("searches the term, the reading and the meaning", () => {
    const entry = open.find((e) => /[ァ-ヶ]/.test(e.term))!;

    const byTerm = exploreWords({ q: entry.term }, TODAY);
    expect(byTerm.words.map((w) => w.date)).toContain(entry.date);

    // Hiragana finds a katakana word.
    const byKana = exploreWords({ q: foldForSearch(entry.term) }, TODAY);
    expect(byKana.words.map((w) => w.date)).toContain(entry.date);

    const meaningWord = entry.meaning
      .split(/[\s;,]+/)
      .find((w) => w.length > 3)!;
    const byMeaning = exploreWords({ q: meaningWord.toUpperCase() }, TODAY);
    expect(byMeaning.words.map((w) => w.date)).toContain(entry.date);

    expect(exploreWords({ q: "zzzzzz-no-such-word" }, TODAY).count).toBe(0);
  });

  it("finds a word by its reading typed in romaji, matching only the reading", () => {
    const entry = open.find((e) => e.kana === "たべる")!;
    expect(entry).toBeDefined();

    const found = exploreWords({ q: "taberu" }, TODAY);
    expect(found.words.map((w) => w.date)).toContain(entry.date);
    // Every hit has the kana in its reading, or the letters in its text or meaning.
    for (const w of found.words)
      expect(
        w.kana.includes("たべる") ||
          [w.term, w.kana, w.meaning].some((t) =>
            t.toLowerCase().includes("taberu"),
          ),
      ).toBe(true);
    // Capitals and katakana-folding still work, and a half-typed word is not converted.
    expect(
      exploreWords({ q: "TABERU" }, TODAY).words.map((w) => w.date),
    ).toContain(entry.date);
  });

  it("does not read letters that are no romaji as kana", () => {
    expect(searchFor("taberu")).toEqual({ text: "taberu", reading: "たべる" });
    expect(searchFor("q")).toEqual({ text: "q" });
    expect(searchFor("tea.")).toEqual({ text: "tea." });
    expect(searchFor("たべる")).toEqual({ text: "たべる" });
    expect(searchFor("")).toEqual({ text: "" });
  });

  it("counts each facet over the words the *other* filters leave", () => {
    const result = exploreWords({ level: ["N5"], stratum: ["wago"] }, TODAY);

    // The level facet ignores the level filter but honours the layer one …
    const wagoByLevel = (level: string) =>
      open.filter((e) => e.level === level && e.stratum === "wago").length;
    for (const f of result.facets.level) {
      expect(f.count).toBe(wagoByLevel(f.value));
    }
    // … and picking a facet option yields exactly that many words.
    for (const f of result.facets.stratum) {
      expect(
        exploreWords({ level: ["N5"], stratum: [f.value] }, TODAY).count,
      ).toBe(f.count);
    }
    for (const f of result.facets.process) {
      expect(
        exploreWords(
          { level: ["N5"], stratum: ["wago"], process: [f.value] },
          TODAY,
        ).count,
      ).toBe(f.count);
    }
  });

  it("keeps a word that has any of several choices, or all of them", () => {
    const either = exploreWords({ process: ["rendaku", "wasei"] }, TODAY);
    expect(either.count).toBe(
      open.filter(
        (e) => e.processes.includes("rendaku") || e.processes.includes("wasei"),
      ).length,
    );

    const both = exploreWords(
      { process: ["rendaku", "compound"], match: "all" },
      TODAY,
    );
    expect(both.count).toBe(
      open.filter(
        (e) =>
          e.processes.includes("rendaku") && e.processes.includes("compound"),
      ).length,
    );
    expect(both.count).toBeGreaterThan(0);
    expect(both.count).toBeLessThan(
      exploreWords({ process: ["rendaku", "compound"] }, TODAY).count,
    );
  });

  it("reads several levels or layers as any, even when asked for all", () => {
    const levels = exploreWords({ level: ["N5", "N4"], match: "all" }, TODAY);
    expect(levels.count).toBe(
      open.filter((e) => e.level === "N5" || e.level === "N4").length,
    );
  });

  it("finds the words with no stated layer under 'unstated'", () => {
    const unstated = exploreWords({ stratum: ["unstated"] }, TODAY);

    expect(unstated.count).toBe(open.filter((e) => !e.stratum).length);
    expect(unstated.count).toBeGreaterThan(0);
    expect(unstated.words.every((w) => w.stratum === undefined)).toBe(true);
    expect(
      exploreWords({}, TODAY).facets.stratum.map((f) => f.value),
    ).toContain("unstated");
    // Every open word is in exactly one layer facet.
    expect(
      exploreWords({}, TODAY).facets.stratum.reduce((n, f) => n + f.count, 0),
    ).toBe(open.length);
  });

  it("filters by part-of-speech group", () => {
    const verbs = exploreWords({ pos: ["verb"] }, TODAY);

    expect(verbs.count).toBe(
      open.filter((e) => posGroupsOf(e.pos).includes("verb")).length,
    );
    expect(verbs.count).toBeGreaterThan(0);
    expect(
      exploreWords({ pos: ["verb", "adjective"] }, TODAY).count,
    ).toBeGreaterThan(verbs.count);
    expect(
      exploreWords({ pos: ["verb", "noun"], match: "all" }, TODAY).count,
    ).toBe(
      open.filter((e) => {
        const g = posGroupsOf(e.pos);
        return g.includes("verb") && g.includes("noun");
      }).length,
    );
  });

  it("filters by how common JMdict says a word is", () => {
    const common = exploreWords({ frequency: ["common"] }, TODAY);

    expect(common.count).toBe(
      open.filter((e) => frequencyOf(e.priority) === "common").length,
    );
    expect(common.count).toBeGreaterThan(0);
    expect(common.count).toBeLessThan(open.length);
    // Every word is in exactly one group, so the facet counts add up.
    expect(
      exploreWords({}, TODAY).facets.frequency.reduce((n, f) => n + f.count, 0),
    ).toBe(open.length);
    expect(
      exploreWords({ frequency: ["common", "less"] }, TODAY).count,
    ).toBeGreaterThan(common.count);
    // The other filters narrow the same way a facet's count says they will.
    const verbs = exploreWords({ pos: ["verb"] }, TODAY).facets.frequency;
    const both = exploreWords({ pos: ["verb"], frequency: ["common"] }, TODAY);
    expect(both.count).toBe(verbs.find((f) => f.value === "common")!.count);
  });

  it("filters by the pattern of the accents an entry shows", () => {
    const flat = exploreWords({ pitch: ["heiban"] }, TODAY);
    const none = exploreWords({ pitch: ["unstated"] }, TODAY);

    expect(flat.count).toBe(
      open.filter((e) => pitchTypesOf(e.kana, e.pitch).includes("heiban"))
        .length,
    );
    expect(flat.count).toBeGreaterThan(0);
    expect(none.count).toBe(open.filter((e) => !e.pitch?.length).length);
    expect(none.count).toBeGreaterThan(0);
    for (const w of none.words)
      expect(open.find((e) => e.date === w.date)!.pitch).toBeUndefined();
    // A word given two accents of different patterns is in each, so "all"
    // finds exactly those.
    const both = exploreWords(
      { pitch: ["heiban", "atamadaka"], match: "all" },
      TODAY,
    );
    expect(both.count).toBe(
      open.filter((e) => {
        const types = pitchTypesOf(e.kana, e.pitch);
        return types.includes("heiban") && types.includes("atamadaka");
      }).length,
    );
    expect(both.count).toBeGreaterThan(0);
    // The facet counts what the filter would leave.
    const facet = exploreWords({ level: ["N5"] }, TODAY).facets.pitch;
    expect(facet.map((f) => f.value)).toEqual([
      "heiban",
      "atamadaka",
      "nakadaka",
      "odaka",
      "unstated",
    ]);
    expect(exploreWords({ level: ["N5"], pitch: ["odaka"] }, TODAY).count).toBe(
      facet.find((f) => f.value === "odaka")!.count,
    );
  });

  it("summarises a word without its sources or morphemes", () => {
    const [first] = exploreWords({}, "2022-10-08").words;

    expect(Object.keys(first!).sort()).toEqual(
      [
        "date",
        "kana",
        "level",
        "meaning",
        "processes",
        "stratum",
        "term",
      ].sort(),
    );
  });
});

describe("exploreWords limit", () => {
  it("keeps the newest matches and still counts them all", () => {
    const all = exploreWords({}, TODAY);
    const some = exploreWords({}, TODAY, 2);

    expect(some.count).toBe(all.count);
    expect(some.words.map((w) => w.date)).toEqual(
      all.words.slice(0, 2).map((w) => w.date),
    );
    expect(some.facets).toEqual(all.facets);
  });
});

describe("exploreWords sort", () => {
  const datesOf = (r: { words: { date: string }[] }) =>
    r.words.map((w) => w.date);
  /** ISO dates compare as strings, so this is the calendar order. */
  const byDate = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  /** Katakana to hiragana by hand: the katakana block sits 0x60 above the hiragana.
   *  Deliberately not shared/japanese.ts: this is an independent oracle for the sort. */
  const hira = (s: string) =>
    s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  /** N5 is -5, N1 is -1, so ascending puts the easiest level first. */
  const levelRank = (level: string) => -Number(level.slice(1));
  /** Each order written out by hand; every tie is broken by date, oldest first. */
  const ORDER: Record<ExploreSort, (a: WordEntry, b: WordEntry) => number> = {
    newest: (a, b) => byDate(b.date, a.date),
    oldest: (a, b) => byDate(a.date, b.date),
    easiest: (a, b) =>
      levelRank(a.level) - levelRank(b.level) || byDate(a.date, b.date),
    reading: (a, b) =>
      hira(a.kana).localeCompare(hira(b.kana), "ja") || byDate(a.date, b.date),
    // No text to match, so "best match" is newest first (ranking with text is
    // covered below).
    relevance: (a, b) => byDate(b.date, a.date),
  };

  it("newest first is the default, and sort=newest is the same list", () => {
    const expected = open.map((e) => e.date).sort((a, b) => byDate(b, a));

    expect(datesOf(exploreWords({}, TODAY))).toEqual(expected);
    expect(datesOf(exploreWords({ sort: "newest" }, TODAY))).toEqual(expected);
  });

  it("oldest first lists the earliest opening date first", () => {
    expect(datesOf(exploreWords({ sort: "oldest" }, TODAY))).toEqual(
      open.map((e) => e.date).sort(byDate),
    );
  });

  it("easiest first puts N5 first through N1, each level oldest first", () => {
    const expected = [...open]
      .sort(
        (a, b) =>
          levelRank(a.level) - levelRank(b.level) || byDate(a.date, b.date),
      )
      .map((e) => e.date);
    const got = exploreWords({ sort: "easiest" }, TODAY).words;

    expect(got.map((w) => w.date)).toEqual(expected);
    // Within one level the dates run oldest first, and the levels never go back.
    const levels = got.map((w) => levelRank(w.level));
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
  });

  it("reading orders by the kana with katakana read as hiragana, ties oldest first", () => {
    const expected = [...open]
      .sort(
        (a, b) =>
          hira(a.kana).localeCompare(hira(b.kana), "ja") ||
          byDate(a.date, b.date),
      )
      .map((e) => e.date);

    expect(datesOf(exploreWords({ sort: "reading" }, TODAY))).toEqual(expected);

    // Two open words with the same reading are told apart by date, oldest first.
    const sameReading = open.find((e) =>
      open.some((o) => o !== e && hira(o.kana) === hira(e.kana)),
    );
    expect(sameReading).toBeDefined();
    const tied = open
      .filter((o) => hira(o.kana) === hira(sameReading!.kana))
      .map((o) => o.date)
      .sort(byDate);
    const order = datesOf(exploreWords({ sort: "reading" }, TODAY));
    const positions = tied.map((d) => order.indexOf(d));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("filters first, then sorts the matches", () => {
    const rendaku = open
      .filter((e) => e.processes.includes("rendaku"))
      .map((e) => e.date)
      .sort(byDate);

    expect(
      datesOf(exploreWords({ process: ["rendaku"], sort: "oldest" }, TODAY)),
    ).toEqual(rendaku);
  });

  it.each(EXPLORE_SORT_IDS)(
    "%s: a limit keeps the first matches in that order and still counts all",
    (sort) => {
      const all = exploreWords({ sort }, TODAY);
      for (const n of [1, EXPLORE_PAGE_SIZE, EXPLORE_PAGE_SIZE * 2]) {
        const page = exploreWords({ sort }, TODAY, n);
        // Show more asks for a longer limit of the same order, so each page is a prefix.
        expect(datesOf(page)).toEqual(datesOf(all).slice(0, n));
        expect(page.count).toBe(all.count);
      }
    },
  );

  it("the sort leaves the count, total and every facet alone", () => {
    const base = exploreWords({ level: ["N5"] }, TODAY);
    for (const sort of EXPLORE_SORT_IDS) {
      const r = exploreWords({ level: ["N5"], sort }, TODAY);
      expect(r.count).toBe(base.count);
      expect(r.total).toBe(base.total);
      expect(r.facets).toEqual(base.facets);
    }
  });

  it("is deterministic: the input order does not change the answer, and the entries stay in their own order", () => {
    const before = WORD_ENTRIES.map((e) => e.date);
    const reversed = [...open].reverse();
    const rotated = [...open.slice(1), open[0]!];
    for (const sort of EXPLORE_SORT_IDS) {
      const expected = [...open].sort(ORDER[sort]).map((e) => e.date);
      expect(datesOf(exploreWords({ sort }, TODAY))).toEqual(expected);
      expect(datesOf(exploreEntries(reversed, { sort }))).toEqual(expected);
      expect(datesOf(exploreEntries(rotated, { sort }))).toEqual(expected);
    }
    expect(WORD_ENTRIES.map((e) => e.date)).toEqual(before);
  });
});

describe("exploreWords best match", () => {
  const first = (q: string, extra = {}) =>
    exploreWords({ q, ...extra }, TODAY, 8).words.map((w) => w.term);

  it("puts 水 first for its spelling, its romaji, its reading and its English", () => {
    for (const q of ["水", "mizu", "みず", "ミズ", "water"])
      expect(first(q)[0], q).toBe("水");
  });

  it("is the order of a search with no sort, and an explicit newest still works", () => {
    expect(exploreWords({ q: "水" }, TODAY).words[0]!.term).toBe("水");
    const newest = exploreWords({ q: "水", sort: "newest" }, TODAY).words;
    expect(newest.map((w) => w.date)).toEqual(
      newest.map((w) => w.date).sort((a, b) => b.localeCompare(a)),
    );
  });

  it("lists a counter or an affix on the first page of its own search", () => {
    const waved = WORD_ENTRIES.filter((e) => /^[～〜]|[～〜]$/.test(e.term));
    expect(waved.length).toBeGreaterThan(0);
    const last = WORD_ENTRIES.at(-1)!.date;
    for (const { term, date } of waved)
      expect(
        exploreWords({ q: term }, last, EXPLORE_PAGE_SIZE).words.map(
          (w) => w.date,
        ),
        term,
      ).toContain(date);
  });

  it("ranks exact, then beginning, then a whole word, then inside", () => {
    const list = [
      {
        ...open[0]!,
        date: "2001-01-04",
        term: "島",
        kana: "しま",
        meaning: "a sea waterway",
      },
      {
        ...open[0]!,
        date: "2001-01-03",
        term: "雨",
        kana: "あめ",
        meaning: "falling water",
      },
      {
        ...open[0]!,
        date: "2001-01-02",
        term: "滝",
        kana: "たき",
        meaning: "waterfall",
      },
      {
        ...open[0]!,
        date: "2001-01-01",
        term: "湯",
        kana: "ゆ",
        meaning: "water, hot water",
      },
      {
        ...open[0]!,
        date: "2001-01-05",
        term: "川",
        kana: "かわ",
        meaning: "the water of a river",
      },
    ];
    expect(
      exploreEntries(list, { q: "water" }).words.map((w) => w.term),
    ).toEqual(["湯", "滝", "雨", "川", "島"]);
  });

  it("breaks a tie by commonness, then the easier level", () => {
    const common = { ...open[0]!, term: "甲", kana: "こう", meaning: "x" };
    const list = [
      { ...common, date: "2001-01-01", priority: [], level: "N5" as const },
      {
        ...common,
        date: "2001-01-02",
        priority: ["news2"],
        level: "N1" as const,
      },
      {
        ...common,
        date: "2001-01-03",
        priority: ["ichi1"],
        level: "N1" as const,
      },
      {
        ...common,
        date: "2001-01-04",
        priority: ["ichi1"],
        level: "N5" as const,
      },
    ];
    expect(exploreEntries(list, { q: "x" }).words.map((w) => w.date)).toEqual([
      "2001-01-04",
      "2001-01-03",
      "2001-01-02",
      "2001-01-01",
    ]);
  });

  it("splits the text on any space, so 水 道 finds 水道", () => {
    for (const q of ["水 道", "水　道", " 水   道 "]) {
      const terms = first(q);
      expect(terms, q).toContain("水道");
    }
    expect(first("水 道")[0]).toBe("水道");
  });

  it("still finds an English phrase, and a phrase with a stray word is no match", () => {
    expect(first("water well")).toEqual(["井戸"]);
    // Each word starts a word of the meaning: not the "eat" inside "death".
    expect(first("to eat")[0]).toBe("食べる");
    expect(first("to eat")).not.toContain("人生");
    // A verb is named by its gloss without the "to".
    expect(first("go").slice(0, 8)).toContain("行く");
    expect(first("water zzzzqq")).toEqual([]);
  });
});
