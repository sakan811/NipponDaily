import { describe, it, expect } from "vitest";
import { RELATED_LIMIT } from "~~/shared/limits";
import {
  readingKey,
  referencesFor,
  relatedWords,
  soundAlikesOf,
} from "~~/shared/related";
import { WORD_ENTRIES } from "~~/shared/words";

const TODAY = "2010-05-10";
const entry = (date: string) => WORD_ENTRIES.find((e) => e.date === date)!;

describe("relatedWords", () => {
  it("offers at most a handful of other words, never the entry itself", () => {
    const words = relatedWords(entry("2009-07-10"), TODAY);

    expect(words.length).toBeGreaterThan(0);
    expect(words.length).toBeLessThanOrEqual(RELATED_LIMIT);
    expect(words.map((w) => w.date)).not.toContain("2009-07-10");
    expect(new Set(words.map((w) => w.date)).size).toBe(words.length);
  });

  it("ranks words that share a part first, and says which part", () => {
    // 月曜日 is 月 + 曜 + 日; the other weekdays share 曜 and 日.
    const words = relatedWords(entry("2009-07-10"), TODAY);

    expect(words[0]!.shared.parts.length).toBeGreaterThan(0);
    const partsShared = words.map((w) => w.shared.parts.length);
    expect(partsShared).toEqual([...partsShared].sort((a, b) => b - a));
    for (const w of words) {
      const own = new Set(entry(w.date).morphemes.map((m) => m.text));
      for (const part of w.shared.parts) {
        expect(own.has(part)).toBe(true);
        expect(entry("2009-07-10").morphemes.map((m) => m.text)).toContain(
          part,
        );
      }
    }
  });

  it("only reports sharing that is really there", () => {
    const base = entry("2010-02-10"); // 手紙
    for (const w of relatedWords(base, TODAY)) {
      const other = entry(w.date);
      for (const p of w.shared.processes) {
        expect(base.processes).toContain(p);
        expect(other.processes).toContain(p);
      }
      if (w.shared.stratum) {
        expect(base.stratum).toBe(w.shared.stratum);
        expect(other.stratum).toBe(w.shared.stratum);
      }
      expect(
        w.shared.parts.length || w.shared.processes.length || w.shared.stratum,
      ).toBeTruthy();
    }
  });

  it("does not pad the row with words that share only a very common tag", () => {
    // 今年 has no parts and no stated layer; every other open word sharing its
    // "compound" and "borrowing" tags is a weak match, so none is offered.
    expect(relatedWords(entry("2009-05-11"), TODAY)).toEqual([]);
  });

  it("carries the fields the card shows", () => {
    const [w] = relatedWords(entry("2010-02-10"), TODAY);
    const e = entry(w!.date);

    expect(w).toMatchObject({
      date: e.date,
      term: e.term,
      kana: e.kana,
      meaning: e.meaning,
    });
  });

  it("never offers a word that has not opened", () => {
    // On 2009-07-16 only the first 67 days are open.
    const words = relatedWords(entry("2009-07-10"), "2009-07-16");

    expect(words.length).toBeGreaterThan(0);
    for (const w of words) expect(w.date <= "2009-07-16").toBe(true);
    // Same entry, an earlier "today": nothing from after it can appear either.
    for (const w of relatedWords(entry("2009-05-14"), "2009-05-20")) {
      expect(w.date <= "2009-05-20").toBe(true);
    }
  });

  it("is empty when no other word has opened", () => {
    expect(relatedWords(entry("2009-05-11"), "2009-05-11")).toEqual([]);
  });
});

describe("relatedWords cost", () => {
  // Every word page asks for this, so it runs for each page a crawler walks.
  // It once counted how common a process or layer is again for each candidate
  // and took about a second an entry; counted once, it takes a few
  // milliseconds. The bound is loose enough for a slow CI machine and an
  // order of magnitude under the old cost.
  it("answers for the whole catalogue in milliseconds, not a second", () => {
    const today = WORD_ENTRIES.at(-1)!.date;
    const sample = WORD_ENTRIES.filter((_, i) => i % 400 === 0);

    const start = performance.now();
    for (const e of sample) relatedWords(e, today);
    const perEntry = (performance.now() - start) / sample.length;

    expect(sample.length).toBeGreaterThan(10);
    expect(perEntry).toBeLessThan(150);
  });
});

describe("referencesFor", () => {
  const withRefs = WORD_ENTRIES.find(
    (e) => e.antonyms?.length && e.date <= TODAY,
  )!;

  it("hands back the entry's own references, in order, and nothing else", () => {
    const { antonyms, seeAlso } = referencesFor(withRefs, "2026-12-31");

    expect(antonyms.map(({ term, kana }) => ({ term, kana }))).toEqual(
      withRefs.antonyms!.map(({ term, kana }) => ({ term, kana })),
    );
    expect(seeAlso.map((r) => r.term)).toEqual(
      (withRefs.seeAlso ?? []).map((r) => r.term),
    );
  });

  it("links a reference only to a word that has opened, and only when it is just one", () => {
    // 異常 いじょう (2005-06 or so) points at 正常: it links once 正常 has opened.
    const entry = WORD_ENTRIES.find((e) => e.term === "異常")!;
    const target = WORD_ENTRIES.find((e) => e.term === "正常")!;
    expect(target).toBeDefined();

    const before = referencesFor(entry, "2005-01-01");
    expect(before.antonyms[0]!.word).toBeUndefined();

    const after = referencesFor(entry, "2026-12-31");
    expect(after.antonyms[0]!.word).toMatchObject({
      date: target.date,
      term: "正常",
    });
  });

  it("never names a word whose day has not come", () => {
    for (const e of WORD_ENTRIES.filter((x) => x.date <= TODAY)) {
      const { antonyms, seeAlso } = referencesFor(e, TODAY);
      for (const r of [...antonyms, ...seeAlso])
        if (r.word) expect(r.word.date <= TODAY).toBe(true);
    }
  });

  it("leaves a reference with two candidate words unlinked", () => {
    // 上 alone is うえ, かみ and じょう once all of them are open.
    const entry = WORD_ENTRIES.find((e) => e.term === "下" && e.kana === "げ")!;
    const ups = WORD_ENTRIES.filter((e) => e.term === "上");
    expect(ups.length).toBeGreaterThan(1);
    const { seeAlso } = referencesFor(entry, "2099-12-31");
    expect(seeAlso.find((r) => r.term === "上")?.word).toBeUndefined();
  });
});

describe("soundAlikesOf", () => {
  it("lists the open words read the same with another spelling, each with its accents", () => {
    // 橋, 箸 and 端 are all はし, and each entry shows a different accent.
    const bridge = WORD_ENTRIES.find((e) => e.term === "橋")!;
    const words = soundAlikesOf(bridge, "2026-12-31");

    expect(words.map((w) => w.term)).toEqual(["箸", "端"]);
    for (const w of words) {
      const own = entry(w.date);
      expect(readingKey(own.kana)).toBe(readingKey(bridge.kana));
      expect(w.pitch).toEqual(own.pitch);
    }
  });

  it("leaves out the entry itself and any word that has not opened", () => {
    const bridge = WORD_ENTRIES.find((e) => e.term === "橋")!;
    const before = soundAlikesOf(bridge, "2017-08-31");

    expect(before.map((w) => w.term)).toEqual(["箸"]);
    expect(before.map((w) => w.date)).not.toContain(bridge.date);
  });

  it("leaves out pitch where the word's entry shows none", () => {
    const words = soundAlikesOf(
      WORD_ENTRIES.find((e) => e.term === "帰る")!,
      "2026-12-31",
    );
    const sori = words.find((w) => w.term === "反る")!;

    expect(entry(sori.date).pitch).toBeUndefined();
    expect(sori).not.toHaveProperty("pitch");
  });

  it("reads katakana and hiragana alike", () => {
    expect(readingKey("ハシ")).toBe("はし");
  });
});

describe("memoized answers", () => {
  const withReferences = WORD_ENTRIES.filter(
    (e) => e.antonyms?.length || e.seeAlso?.length,
  ).slice(0, 2);
  const keys = [
    "2009-07-10",
    "2010-02-10",
    ...withReferences.map((e) => e.date),
  ];

  it("relatedWords equals its uncached computation for real words", () => {
    for (const date of keys) {
      expect(relatedWords(entry(date), TODAY)).toEqual(
        relatedWords.uncached(entry(date), TODAY),
      );
    }
  });

  it("referencesFor equals its uncached computation for real words", () => {
    for (const e of withReferences) {
      expect(referencesFor(e, TODAY)).toEqual(referencesFor.uncached(e, TODAY));
    }
  });

  it("does not freeze the catalogue's own reference objects", () => {
    for (const e of withReferences) {
      referencesFor(e, TODAY);
      for (const ref of e.antonyms ?? [])
        expect(Object.isFrozen(ref)).toBe(false);
    }
  });

  it("answers a modified copy of an entry as that copy, not as the catalogue's", () => {
    const base = entry("2009-07-10");
    const copy = { ...base, morphemes: [] };

    expect(relatedWords(copy, TODAY)).toEqual(
      relatedWords.uncached(copy, TODAY),
    );
    expect(relatedWords(copy, TODAY)).not.toEqual(relatedWords(base, TODAY));
    for (const e of withReferences) {
      const bare = { ...e, antonyms: [], seeAlso: [] };
      expect(referencesFor(bare, TODAY)).toEqual(
        referencesFor.uncached(bare, TODAY),
      );
    }
  });

  it("does not throw for an entry whose date the catalogue lacks", () => {
    const stray = { ...entry("2009-07-10"), date: "2001-01-01" };

    expect(() => relatedWords(stray, TODAY)).not.toThrow();
    expect(relatedWords(stray, TODAY)).toEqual(
      relatedWords.uncached(stray, TODAY),
    );
    expect(() => referencesFor(stray, TODAY)).not.toThrow();
    expect(referencesFor(stray, TODAY)).toEqual(
      referencesFor.uncached(stray, TODAY),
    );
  });
});
