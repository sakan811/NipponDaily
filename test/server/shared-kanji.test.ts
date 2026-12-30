import { describe, it, expect } from "vitest";
import {
  ASKED_SHAPES,
  kanjiDetail,
  kanjiGap,
  kanjiIndex,
  kanjiLookAlikes,
  readingKindOf,
} from "~~/shared/kanji";
import KANJI_REFERENCE from "~~/data/reference/kanji.json";
import COMPONENT_REFERENCE from "~~/data/reference/components.json";
import { KANJI_ALSO_LIMIT, KANJI_LOOK_ALIKE_LIMIT } from "~~/shared/limits";
import { partDetail } from "~~/shared/parts";
import { WORD_ENTRIES } from "~~/shared/words";

const TODAY = "2022-12-13";
const open = WORD_ENTRIES.filter((e) => e.date <= TODAY);
const withChar = (c: string, today = TODAY) =>
  WORD_ENTRIES.filter((e) => e.date <= today && e.term.includes(c));

describe("kanjiIndex", () => {
  it("lists the kanji of the open words, most-used first, with their grade", () => {
    const index = kanjiIndex(TODAY);

    expect(index[0]!.count).toBeGreaterThanOrEqual(index[1]!.count);
    const day = index.find((k) => k.char === "日")!;
    expect(day.count).toBe(withChar("日").length);
    expect(day.grade).toBe(1);
    // Every character of every open term is listed once.
    const chars = new Set(
      open.flatMap((e) => e.term.match(/[㐀-䶿一-鿿]/gu) ?? []),
    );
    expect(index.map((k) => k.char).sort()).toEqual([...chars].sort());
  });

  it("never lists a kanji only an upcoming word uses", () => {
    const first = WORD_ENTRIES[0]!;
    const later = WORD_ENTRIES.find(
      (e) => e.date > first.date && /[㐀-䶿一-鿿]/u.test(e.term),
    )!;
    const only = [...later.term.match(/[㐀-䶿一-鿿]/gu)!].find(
      (c) =>
        !WORD_ENTRIES.some((e) => e.date <= first.date && e.term.includes(c)),
    )!;
    expect(kanjiIndex(first.date).map((k) => k.char)).not.toContain(only);
    expect(kanjiIndex(later.date).map((k) => k.char)).toContain(only);
  });
});

describe("kanjiGap", () => {
  it("leaves a kanji out of a word where no choice also fits", () => {
    const kunOf = (c: string) =>
      (KANJI_REFERENCE.kanji as any)[c].kun.map((k: string) =>
        k.replace(/-/g, ""),
      );
    let gaps = 0;
    for (const { char } of kanjiIndex(TODAY).slice(0, 150)) {
      const gap = kanjiGap(char, withChar(char), TODAY);
      if (!gap) continue;
      gaps++;
      expect(gap.word.term).not.toBe(char);
      expect(gap.word.term.split(char)).toHaveLength(2);
      const near = kanjiLookAlikes(char, TODAY)!.map((k) => k.char);
      for (const other of gap.without) {
        expect(near).toContain(other.char);
        const term = gap.word.term.replace(char, other.char);
        expect(
          open.some((e) => e.term === term && e.kana === gap.word.kana),
          term,
        ).toBe(false);
        for (const kun of kunOf(other.char))
          expect(kunOf(char), `${char} ${other.char}`).not.toContain(kun);
      }
    }
    expect(gaps).toBeGreaterThan(100);
  });
});

describe("kanjiDetail", () => {
  it("gives KANJIDIC2's record and the open words written with it", () => {
    const d = kanjiDetail("日", TODAY)!;

    expect(d).toMatchObject({ char: "日", strokeCount: 4, grade: 1 });
    expect(d.on).toContain("ニチ");
    expect(d.kun).toContain("ひ");
    expect(d.meanings).toContain("day");
    expect(d.count).toBe(withChar("日").length);
    expect(d.words.map((w) => w.date)).toEqual(
      withChar("日").map((e) => e.date),
    );
    expect(d.isPart).toBe(partDetail("日", TODAY) !== undefined);
    for (const w of d.words)
      expect(w.level).toBe(
        withChar("日").find((e) => e.date === w.date)!.level,
      );
  });

  it("gives the shapes KRADFILE lists, each with other open kanji that contain it", () => {
    const d = kanjiDetail("明", TODAY)!;

    expect(d.components!.map((c) => c.text)).toEqual(["月", "日"]);
    const sun = d.components!.find((c) => c.text === "日")!;
    expect(sun.isKanji).toBe(true);
    expect(sun.also).not.toContain("明");
    // The shape 日 is the kanji 日: it is not listed as another kanji with it.
    expect(sun.also).not.toContain("日");
    expect(sun.also.length).toBeLessThanOrEqual(KANJI_ALSO_LIMIT);
    expect(sun.alsoCount).toBeGreaterThanOrEqual(sun.also.length);
    // Every kanji named has an open word, so it has a page.
    const open = new Set(kanjiIndex(TODAY).map((k) => k.char));
    for (const c of sun.also) expect(open.has(c), c).toBe(true);
  });

  it("names a shape that is not a kanji without claiming a page for it", () => {
    const strokeShapes = kanjiDetail("語", TODAY)!.components!.filter(
      (c) => !c.isKanji,
    );
    const everything = kanjiDetail("親", TODAY)!.components!;
    expect(everything.some((c) => c.text === "亠" && !c.isKanji)).toBe(true);
    for (const c of strokeShapes)
      expect(kanjiDetail(c.text, TODAY)).toBeUndefined();
  });

  it("never offers a kanji only an upcoming word uses as one that shares a shape", () => {
    const early = "2005-07-31";
    const index = new Set(kanjiIndex(early).map((k) => k.char));
    for (const char of index)
      for (const c of kanjiDetail(char, early)?.components ?? [])
        for (const other of c.also) expect(index.has(other), other).toBe(true);
  });

  it("gives the kanji that look most like it first, and none not yet open", () => {
    const like = kanjiDetail("未", TODAY)!.lookAlikes!.map((k) => k.char);
    expect(like).toContain("味");
    expect(like).toContain("末");
    expect(like).not.toContain("未");
    expect(like.length).toBeLessThanOrEqual(KANJI_LOOK_ALIKE_LIMIT);

    const early = "2005-07-31";
    const index = new Set(kanjiIndex(early).map((k) => k.char));
    for (const char of index) {
      const d = kanjiDetail(char, early)!;
      for (const o of [...(d.lookAlikes ?? []), ...(d.shape?.without ?? [])])
        expect(index.has(o.char), o.char).toBe(true);
    }
  });

  it("asks for a shape the kanji has, beside kanji that do not have it", () => {
    const listed = COMPONENT_REFERENCE.components as Record<string, string[]>;
    const uses = Object.values(listed).flat();
    for (const s of ASKED_SHAPES) expect(uses, s).toContain(s);

    const asked = kanjiIndex(TODAY).filter((k) => k.shape);
    expect(asked.length).toBeGreaterThan(100);
    for (const { char, shape } of asked) {
      const d = kanjiDetail(char, TODAY)!;
      expect(d.shape!.text).toBe(shape);
      expect(listed[char], char).toContain(shape);
      expect(shape).not.toBe(char);
      expect(d.shape!.without.length, char).toBeGreaterThan(0);
      for (const o of d.shape!.without) {
        expect(o.char).not.toBe(shape);
        // Nor inside one of its own shapes: 嵐 holds 風, which holds 虫.
        for (const s of [o.char, ...(listed[o.char] ?? [])])
          expect(listed[s] ?? [], `${o.char} for ${shape}`).not.toContain(
            shape,
          );
      }
    }
  });

  it("gives KanjiVG's strokes, as many as KANJIDIC2 counts", () => {
    const d = kanjiDetail("日", TODAY)!;
    expect(d.strokes).toHaveLength(d.strokeCount);
    expect(d.strokes![0]).toMatch(/^[Mm]/);
  });

  it("gives no strokes where the two sources count differently", () => {
    const entry = WORD_ENTRIES.find((e) => e.term.includes("飴"))!;
    const d = kanjiDetail("飴", entry.date);
    expect(d).toBeDefined();
    expect(d!.strokes).toBeUndefined();
  });

  it("is undefined for a kanji no open word uses, and for a non-kanji", () => {
    const first = WORD_ENTRIES[0]!.date;
    const later = WORD_ENTRIES.find(
      (e) => e.date > first && e.term.length > 1,
    )!;
    const char = [...later.term].find(
      (c) =>
        /[㐀-䶿一-鿿]/u.test(c) &&
        !WORD_ENTRIES.some((e) => e.date <= first && e.term.includes(c)),
    );
    if (char) {
      expect(kanjiDetail(char, first)).toBeUndefined();
      expect(kanjiDetail(char, later.date)).toBeDefined();
    }
    expect(kanjiDetail("あ", TODAY)).toBeUndefined();
    expect(kanjiDetail("x", TODAY)).toBeUndefined();
  });
});

describe("kanjiDetail memo", () => {
  it("equals its uncached computation for real kanji", () => {
    for (const char of ["日", "月", "本"]) {
      expect(kanjiDetail(char, TODAY)).toEqual(
        kanjiDetail.uncached(char, TODAY),
      );
    }
  });

  it("does not freeze the shared kanji records it copies", () => {
    const detail = kanjiDetail("日", TODAY)!;
    expect(Object.isFrozen(detail.on)).toBe(true);
    expect(Object.isFrozen(detail.meanings)).toBe(true);
    expect(detail.on).not.toBe(kanjiDetail.uncached("日", TODAY)!.on);
  });
});

describe("readingKindOf", () => {
  const kanji = KANJI_REFERENCE.kanji as Record<
    string,
    { on: string[]; kun: string[] }
  >;
  const record = kanji["日"]!;
  const eat = kanji["食"]!;
  const hira = (s: string) =>
    s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const on = hira(record.on[0]!);
  const kun = record.kun.find((k) => !k.includes("-") && !k.includes("."))!;
  const rendaku = record.kun.find((k) => k.startsWith("-"))!.slice(1);
  const part = (text: string, reading: string, extra = {}) => ({
    text,
    reading,
    meaning: "day",
    ...extra,
  });

  it("names an on'yomi or a kun'yomi only on an exact match of one kind", () => {
    expect(readingKindOf("日", record, [part("日", on)])).toBe("on");
    expect(readingKindOf("日", record, [part("日", kun)])).toBe("kun");
    // Rendaku: the reading before the change is the one compared.
    expect(
      readingKindOf("日", record, [part("日", rendaku, { base: kun })]),
    ).toBe("kun");
  });

  it("says nothing without a matching part, for an irregular one, or for both kinds", () => {
    expect(readingKindOf("日", record, [])).toBeUndefined();
    expect(readingKindOf("日", record, [part("日", "たち")])).toBeUndefined();
    expect(
      readingKindOf("日", record, [part("日", on, { irregular: true })]),
    ).toBeUndefined();
    expect(
      readingKindOf("日", record, [part("日", on), part("日", kun)]),
    ).toBeUndefined();
  });

  it("matches a kun'yomi written with its okurigana", () => {
    const [stem, okuri] = eat.kun.find((k) => k.includes("."))!.split(".");
    const reading = hira(stem!) + okuri!.replace(/る$/, "");
    expect(
      readingKindOf("食", eat, [part("食" + okuri!.slice(0, 1), reading)]),
    ).toBe("kun");
    expect(readingKindOf("食", eat, [part("食べ", "たく")])).toBeUndefined();
  });
});
