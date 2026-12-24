import { describe, expect, it } from "vitest";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { loadReference, type RefVocab } from "../../content/reference";
// @ts-expect-error — untyped .mjs script
import { vocabRecord } from "../../../scripts/lib/vocab-record.mjs";

describe("vocabRecord", () => {
  it.each(JLPT_LEVELS)("writes %s's committed records again", (level) => {
    const { vocab } = loadReference(level);
    const recorded = level !== JLPT_LEVELS[0];
    const again = (v: RefVocab & { spellingReadings?: string[] }) =>
      vocabRecord(
        {
          term: v.listTerm,
          kana: v.seedKey.slice(v.listTerm.length + 1),
          meaning: v.meaning,
          listReading: v.listReading,
          listMeaning: v.listMeaning,
        },
        v.id,
        {
          lookupWord: () => v.jmdict,
          readingsOf: () => v.spellingReadings ?? [],
        },
        recorded ? level : undefined,
      );
    // Their order matters too: the file is compared as text.
    for (const v of vocab) {
      const { evidence: _, ...kept } = v;
      expect(JSON.stringify(again(v))).toBe(JSON.stringify(kept));
    }
  });
});
