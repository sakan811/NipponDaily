import { describe, expect, it } from "vitest";
import {
  readingCandidates,
  readingIsAttested,
  // @ts-expect-error — untyped .mjs script
} from "../../../scripts/lib/authoring-evidence.mjs";

interface Entry {
  readings: string[];
  senses: { pos: string[]; glosses: string[] }[];
}
const word = (
  term: string,
  kana: string,
  meaning: string,
  entries: Entry[],
  id = term,
) => ({ id, term, kana, meaning, jmdict: entries });

const entry = (
  readings: string[],
  glosses: string[],
  pos: string[] = ["noun (common) (futsuumeishi)"],
): Entry => ({ readings, senses: [{ pos, glosses }] });

describe("readingCandidates / readingIsAttested", () => {
  it("strips suru markers, affixes and trailing adverb particles", () => {
    expect(readingCandidates("べんきょう (する)")).toContain("べんきょう");
    expect(readingCandidates("コピーする")).toContain("こぴー");
    expect(readingCandidates("ゆっくりと")).toContain("ゆっくり");
    expect(readingCandidates("～ころ")).toEqual(["ころ"]);
  });

  it("accepts a reading JMdict gives, rejects one it doesn't", () => {
    const ok = word("運動", "うんどうする", "exercise", [
      entry(["うんどう"], ["exercise"]),
    ]);
    const bad = word("本", "ぽん", "book", [entry(["ほん"], ["book"])]);
    expect(readingIsAttested(ok)).toBe(true);
    expect(readingIsAttested(bad)).toBe(false);
  });
});
