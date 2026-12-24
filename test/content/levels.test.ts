import { describe, it, expect } from "vitest";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { VOCAB_FORM_CORRECTIONS, servedVocab } from "~~/shared/meanings";
import {
  checkMeaning,
  // @ts-expect-error — untyped .mjs script
} from "~/scripts/lib/word-list.mjs";
import {
  glossesOf,
  loadReference,
  unsupportedSenses,
  vocabIndexes,
} from "./reference";

/**
 * Each level's pool, every word it serves, checked against the JMdict and
 * KANJIDIC2 evidence in data/reference/<level>-reference.json; see
 * /docs/authoring. The first level, whose evidence is built on its own, has
 * more checks in vocabulary.test.ts.
 */
describe.each(JLPT_LEVELS.slice(1))("every served %s word", (level) => {
  const reference = loadReference(level);
  const { vocabBySeedKey } = vocabIndexes(reference);

  it("is a real dictionary word with that reading", () => {
    // Evidence is a JMdict headword, or (recorded by the reference builder)
    // a bound affix kanji read as KANJIDIC2 says it can be, or a set phrase
    // made only of real words.
    const unknown = reference.vocab.filter(
      (v) => v.jmdict.length === 0 && !v.evidence,
    );
    expect(
      unknown.map((v) => `${v.id}: ${v.term} (${v.kana})`),
      "not in JMdict — fix it in shared/meanings.ts VOCAB_FORM_CORRECTIONS",
    ).toEqual([]);
    expect(reference.meta.unresolvedInJmdict).toEqual([]);
  });

  it("has no meaning that reverses JMdict's (this ↔ that, …)", () => {
    const reversed = reference.vocab
      .map((v) =>
        checkMeaning(
          { term: v.term, kana: v.kana, meaning: v.meaning },
          { kana: v.kana, allGlosses: glossesOf(v) },
        ),
      )
      .filter(Boolean);
    expect(reversed).toEqual([]);
  });

  it("has a corrected meaning only where JMdict backs it", () => {
    const unsupported = Object.entries(VOCAB_FORM_CORRECTIONS)
      .filter(([key, fix]) => fix.meaning && vocabBySeedKey.has(key))
      .flatMap(([key, fix]) =>
        unsupportedSenses(
          fix.meaning!,
          glossesOf(vocabBySeedKey.get(key)!),
        ).map((sense) => `${key}: ${sense}`),
      );
    expect(unsupported).toEqual([]);
  });

  it("is up to date with shared/meanings.ts (else run pnpm data:reference:jlpt)", () => {
    const stale = reference.vocab.filter((v) => {
      const served = servedVocab({
        term: v.listTerm,
        kana: v.seedKey.slice(v.listTerm.length + 1),
        meaning: v.meaning,
      });
      return (
        served.term !== v.term ||
        served.kana !== v.kana ||
        served.meaning !== v.meaning
      );
    });
    expect(stale.map((v) => v.id)).toEqual([]);
  });

  it("records where its evidence came from", () => {
    expect(Object.keys(reference.meta.sources).sort()).toEqual([
      "jmdict",
      "wordList",
    ]);
  });
});
