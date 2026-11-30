/**
 * How a daily-word entry is stored in data/words/ and read back. Data-free:
 * the generator (scripts/lib/word-entry.mjs), shared/words.ts and the content
 * tests share these functions, so the rule is written once.
 *
 * An example's `ja` is left out of the stored file when its `furigana` is there
 * and joins back to it (the parts are the sentence, cut up; see
 * scripts/lib/furigana.mjs), and its `form` is left out when it is the entry's
 * own `term`. Everywhere else the entry carries both as before: restoredEntry()
 * gives every example its `ja` and `form` again, so WordEntry, the API and the
 * pages see the same shape as the stored file once had.
 */
import type { SentencePart, WordEntry, WordExample } from "../types/index";

/** An example as the file holds it: `ja` only where the furigana does not give
 *  it, `form` only where it is not the entry's term. */
export type StoredExample = Omit<WordExample, "ja" | "form"> & {
  ja?: string;
  form?: string;
};

/** An entry as the file holds it. */
export type StoredEntry = Omit<WordEntry, "examples"> & {
  examples?: StoredExample[];
};

/** The sentence the furigana parts spell out. */
export const furiganaText = (parts: SentencePart[]): string =>
  parts.map((p) => p[0]).join("");

/** An example ready for the file: `ja` dropped where its furigana restores
 *  it, `form` dropped where it is `term`, the entry's own word. */
export function storedExample(ex: WordExample, term: string): StoredExample {
  const dropJa = !!ex.furigana && furiganaText(ex.furigana) === ex.ja;
  const dropForm = ex.form === term;
  if (!dropJa && !dropForm) return ex;
  // Key order as the file writes it: id, ja, en, enId, form, furigana.
  return {
    id: ex.id,
    ...(dropJa ? {} : { ja: ex.ja }),
    en: ex.en,
    enId: ex.enId,
    ...(dropForm ? {} : { form: ex.form }),
    ...(ex.furigana ? { furigana: ex.furigana } : {}),
  };
}

/** An example as the app reads it: `ja` restored from its furigana and `form`
 *  from the entry's `term` where the file left them out. */
export function restoredExample(ex: StoredExample, term: string): WordExample {
  if (ex.ja !== undefined && ex.form !== undefined) return ex as WordExample;
  if (ex.ja === undefined && !ex.furigana)
    throw new Error(`example ${ex.id} has neither ja nor furigana`);
  const { id, ja, en, enId, form, furigana } = ex;
  // The order the generator builds an example in, so the restored object keeps it.
  return {
    id,
    ja: ja ?? furiganaText(furigana!),
    en,
    enId,
    form: form ?? term,
    ...(furigana ? { furigana } : {}),
  };
}

/** An entry as the app reads it, every example's `ja` and `form` restored. */
export function restoredEntry(entry: StoredEntry): WordEntry {
  return entry.examples
    ? {
        ...entry,
        examples: entry.examples.map((ex) => restoredExample(ex, entry.term)),
      }
    : (entry as WordEntry);
}

/** One month's entries as the app reads them. */
export const restoredMonth = (entries: StoredEntry[]): WordEntry[] =>
  entries.map(restoredEntry);
