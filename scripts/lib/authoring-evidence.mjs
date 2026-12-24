/**
 * Whether a pool word's reading is one the committed JMdict evidence
 * (data/reference/<level>-reference.json) attests: the rule
 * test/content/reading-attested.test.ts gates every level on.
 */
import { katakanaToHiragana } from "../../shared/japanese.ts";

/** Katakana -> hiragana, so a reading compares equal however it was written. */
export const toHiragana = katakanaToHiragana;

/** Drops the ～/〜 affix markers and whitespace the word lists put around
 *  prefixes/suffixes/counters. */
export const stripAffix = (s) => s.replace(/[～〜~\s]/g, "");

/** The source lists write suru-nouns as "べんきょう (する)" / "運動する", and
 *  a few adverbs with a trailing と/に that JMdict's headword omits. These
 *  are the candidate readings to look for in JMdict for a listed kana. */
export function readingCandidates(kana) {
  const bare = toHiragana(stripAffix(kana.replace(/\(.*?\)|（.*?）/g, "")));
  const out = new Set([bare]);
  for (const tail of ["する", "と", "に"]) {
    if (bare.endsWith(tail) && bare.length > tail.length) {
      out.add(bare.slice(0, -tail.length));
    }
  }
  return [...out];
}

/** Every reading JMdict attests for the entries matched to this word. */
export function attestedReadings(vocab) {
  return new Set(
    vocab.jmdict.flatMap((e) => e.readings.map((r) => toHiragana(r))),
  );
}

/** True when the word's kana is one JMdict actually gives (or the word has no
 *  JMdict entry at all, which the reference's own unresolved list covers). */
export function readingIsAttested(vocab) {
  if (vocab.jmdict.length === 0) return true;
  const attested = attestedReadings(vocab);
  return readingCandidates(vocab.kana).some((c) => attested.has(c));
}
