/**
 * How a daily-word entry is stored in data/words/ and read back. Data-free:
 * the generator (scripts/lib/word-entry.mjs), shared/words.ts and the content
 * tests share these functions, so the rule is written once.
 *
 * An example's `ja` is left out of the stored file when its `furigana` is there
 * and joins back to it (the parts are the sentence, cut up; see
 * scripts/lib/furigana.mjs). Everywhere else the entry carries `ja` as before:
 * restoredEntry() gives every example its `ja` again, so WordEntry, the API
 * and the pages see the same shape as the stored file once had.
 */
import type { SentencePart, WordEntry, WordExample } from "../types/index";

/** An example as the file holds it: `ja` only where the furigana does not give it. */
export type StoredExample = Omit<WordExample, "ja"> & { ja?: string };

/** An entry as the file holds it. */
export type StoredEntry = Omit<WordEntry, "examples"> & {
  examples?: StoredExample[];
};

/** The sentence the furigana parts spell out. */
export const furiganaText = (parts: SentencePart[]): string =>
  parts.map((p) => p[0]).join("");

/** An example ready for the file: `ja` dropped where its furigana restores it. */
export function storedExample(ex: WordExample): StoredExample {
  if (!ex.furigana || furiganaText(ex.furigana) !== ex.ja) return ex;
  const { ja: _restored, ...rest } = ex;
  return rest;
}

/** An example as the app reads it: `ja` restored from its furigana when the file left it out. */
export function restoredExample(ex: StoredExample): WordExample {
  if (ex.ja !== undefined) return ex as WordExample;
  if (!ex.furigana)
    throw new Error(`example ${ex.id} has neither ja nor furigana`);
  // `id` first, as the file writes it, so the restored object keeps its key order.
  const { id, ...rest } = ex;
  return { id, ja: furiganaText(ex.furigana), ...rest };
}

/** An entry as the app reads it, every example's `ja` restored. */
export function restoredEntry(entry: StoredEntry): WordEntry {
  return entry.examples
    ? { ...entry, examples: entry.examples.map(restoredExample) }
    : (entry as WordEntry);
}

/** One month's entries as the app reads them. */
export const restoredMonth = (entries: StoredEntry[]): WordEntry[] =>
  entries.map(restoredEntry);
