import { describe, expect, it } from "vitest";
import { exploreWords } from "~~/shared/explore";
import { searchFor, soundOf } from "~~/shared/search-text";
import { openWords } from "~~/shared/words";

const TODAY = "2026-12-24";
const finds = (q: string) =>
  exploreWords({ q, limit: 200 } as any, TODAY).words.map((w) => w.kana);

describe("a romaji search", () => {
  it("reads zu and ji as either of the two kana each is written for", () => {
    expect(finds("tsuzuku")).toEqual(finds("tsuduku"));
    expect(finds("tsuzuku")).toContain("つづく");
    expect(finds("hizuke")).toContain("ひづけ");
  });

  it("reads tch as っち, and a doubled vowel as the long mark", () => {
    expect(finds("dotchi")).toContain("どっち");
    expect(searchFor("koohii").reading).toBe(soundOf("コーヒー"));
    expect(searchFor("ko-hi-").reading).toBe(soundOf("コーヒー"));
    expect(searchFor("keeki").reading).toBe(soundOf("ケーキ"));
  });

  it("reads a vowel with a long mark as either way the kana writes it", () => {
    const words = openWords(TODAY);
    const spelt = (kana: string) => words.some((e) => e.kana === kana);
    expect(finds("kōhī")).toEqual(finds("koohii"));
    // おう and おお both write a long o.
    expect(spelt("こうえん") && spelt("おおきい")).toBe(true);
    expect(finds("kōen")).toContain("こうえん");
    expect(finds("ōkii")).toContain("おおきい");
    expect(searchFor("pātī").reading).toBe(searchFor("paatii").reading);
  });

  it("takes the curly apostrophe a phone types", () => {
    expect(searchFor("kon’ya")).toEqual(searchFor("kon'ya"));
  });

  it("leaves kana alone: a spelling is searched as it is spelled", () => {
    const zu = finds("つずく");
    expect(zu).not.toContain("つづく");
    expect(searchFor("つづく").reading).toBeUndefined();
  });

  it("finds every word with づ, ぢ or っち by how it sounds", () => {
    const tricky = openWords(TODAY).filter((e) => /づ|ぢ|っち/.test(e.kana));
    expect(tricky.length).toBeGreaterThan(0);
    for (const e of tricky) expect(soundOf(e.kana)).not.toMatch(/[づぢ]/);
  });
});

describe("a search of several words", () => {
  it("does not mind the punctuation between them", () => {
    expect(finds("bird, chicken")).toEqual(finds("bird chicken"));
    expect(finds("which way, which one")).toContain("どっち");
    expect(finds("famous - celebrated")).toEqual(finds("famous celebrated"));
    expect(finds("bird, chicken").length).toBeGreaterThan(0);
  });

  it("does not mind a mark beside one word", () => {
    expect(finds("water").length).toBeGreaterThan(0);
    for (const q of ["water -", "- water", "water,", "(water)"])
      expect(finds(q), q).toEqual(finds("water"));
  });
});
