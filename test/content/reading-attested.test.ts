import { describe, it, expect } from "vitest";
import { loadReference, type RefVocab } from "./reference";
import {
  readingIsAttested,
  // @ts-expect-error — untyped .mjs script
} from "../../scripts/lib/authoring-evidence.mjs";

/**
 * Every served word's reading, at every level, must be a reading JMdict gives
 * for the entries matched to that word. A word whose kana JMdict doesn't attest
 * is a wrong-reading bug (目下 read めした carrying 'at present' was one, fixed by
 * a VOCAB_FORM_CORRECTIONS entry in shared/meanings.ts).
 */
describe.each(["N5", "N4", "N3", "N2", "N1"])("%s readings", (level) => {
  it("are all attested by JMdict", () => {
    const unattested = loadReference(level)
      .vocab.filter((v: RefVocab) => !readingIsAttested(v))
      .map((v: RefVocab) => `${v.id}: ${v.term} (${v.kana})`);
    expect(
      unattested,
      "kana JMdict doesn't give for this word — correct it in shared/meanings.ts VOCAB_FORM_CORRECTIONS",
    ).toEqual([]);
  });
});
