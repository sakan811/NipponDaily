/**
 * How a daily-word entry is stored in data/words/ and read back. Data-free:
 * the generator (scripts/lib/word-entry.mjs), shared/words.ts and the content
 * tests share these functions, so the rule is written once.
 *
 * An example's `ja` is left out of the stored file when its `furigana` is there
 * and joins back to it (the parts are the sentence, cut up; see
 * scripts/lib/furigana.mjs), and its `form` is left out when it is the entry's
 * own `term`. An entry's `pos` holds JMdict's codes (`n`), not their
 * descriptions; data/reference/pos.json (`pnpm data:pos`) pairs the two.
 * restoredEntry() gives every example its `ja` and `form` again and every tag
 * its description, so WordEntry, the API and the pages see the same shape as
 * the stored file once had. The code table is passed in, so this module stays
 * free of data and the browser can import `furiganaText`.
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

/** JMdict's part-of-speech codes and their descriptions (data/reference/pos.json `pos`). */
export type PosLabels = Readonly<Record<string, string>>;

/** The code for each description, for the generator; throws if two codes share one. */
export function posCodes(labels: PosLabels): Map<string, string> {
  const codes = new Map<string, string>();
  for (const [code, label] of Object.entries(labels)) {
    if (codes.has(label))
      throw new Error(
        `pos codes ${codes.get(label)} and ${code} share "${label}"`,
      );
    codes.set(label, code);
  }
  return codes;
}

/** The tags ready for the file: each description as its JMdict code. */
export function storedPos(
  pos: readonly string[],
  codes: ReadonlyMap<string, string>,
): string[] {
  return pos.map((label) => {
    const code = codes.get(label);
    if (code === undefined)
      throw new Error(`no JMdict pos code for "${label}"; run pnpm data:pos`);
    return code;
  });
}

/** The tags as the app reads them: each code as its description. */
export function restoredPos(
  pos: readonly string[],
  labels: PosLabels,
): string[] {
  return pos.map((code) => {
    const label = labels[code];
    if (label === undefined)
      throw new Error(`unknown JMdict pos code "${code}"; run pnpm data:pos`);
    return label;
  });
}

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

/** An entry as the app reads it: every tag's description and every example's
 *  `ja` and `form` restored. */
export function restoredEntry(
  entry: StoredEntry,
  labels: PosLabels,
): WordEntry {
  // Spread, then overwrite in place, so the entry keeps the file's key order.
  return {
    ...entry,
    pos: restoredPos(entry.pos, labels),
    ...(entry.examples
      ? {
          examples: entry.examples.map((ex) => restoredExample(ex, entry.term)),
        }
      : {}),
  } as WordEntry;
}

/** One month's entries as the app reads them. */
export const restoredMonth = (
  entries: StoredEntry[],
  labels: PosLabels,
): WordEntry[] => entries.map((e) => restoredEntry(e, labels));
