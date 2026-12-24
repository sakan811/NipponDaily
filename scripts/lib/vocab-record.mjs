/** The record of one listed word that every level's evidence snapshot keeps. */
import { servedVocab } from "../../shared/meanings.ts";
import { spellingReadings } from "./jmdict.mjs";

/**
 * The word as the site serves it (the form corrections and enrichments of
 * shared/meanings.ts applied), the list's own values beside it for review, and
 * JMdict's entries for it. `level` is recorded where one is given.
 */
export function vocabRecord(entry, id, dict, level) {
  const { term, kana, meaning } = servedVocab(entry);
  const spellings = spellingReadings(dict, term);
  return {
    id,
    /** `term kana` as listed: the key shared/meanings.ts and the word-list
     *  overrides use. */
    seedKey: `${entry.term} ${entry.kana}`,
    term,
    kana,
    meaning,
    listTerm: entry.term,
    listReading: entry.listReading,
    listMeaning: entry.listMeaning,
    ...(level ? { jlptLevel: level } : {}),
    jmdict: dict.lookupWord(term, kana),
    ...(spellings ? { spellingReadings: spellings } : {}),
  };
}
