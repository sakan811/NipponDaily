import type { LearnMode } from "./learn";
import { searchFor } from "~~/shared/search-text";
import type { ReviewWord } from "~~/types/index";

/**
 * The questions of the flashcards' “Choose” and “Type” styles, built from what
 * the entries already say: the wrong choices are other words' own answers, and
 * a typed answer is compared with the entry's reading. No fact is added.
 */

/** One answer offered. */
export interface Choice {
  text: string;
  right: boolean;
}

/** Wrong answers offered beside the right one. */
const WRONG_CHOICES = 3;

/** A stable number for a text (FNV-1a), so the server and the browser deal the
 *  same choices in the same places. */
const hash = (text: string): number => {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193);
  return h >>> 0;
};
const byHash = <T>(items: readonly T[], key: (item: T) => string): T[] =>
  items
    .map((item) => [hash(key(item)), item] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, item]) => item);

/** The right answer among `wrong` ones, at a place `seed` decides. */
const deal = (right: string, wrong: string[], seed: string): Choice[] =>
  byHash([right, ...wrong], (text) => `${seed}:place:${text}`).map((text) => ({
    text,
    right: text === right,
  }));

/** A meaning's senses, bare: without notes in brackets, “to” or an article. */
const senses = (meaning: string): string[] =>
  meaning
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .split(/[,;/]/)
    .map((s) => s.trim().replace(/^(?:to|an?|the) /, ""))
    .filter(Boolean);

/** Whether `other` could also be a right answer: written or read alike, or
 *  sharing a sense. */
const alike = (word: ReviewWord, other: ReviewWord): boolean => {
  const mine = new Set(senses(word.meaning));
  return (
    word.term === other.term ||
    word.kana === other.kana ||
    senses(other.meaning).some((s) => mine.has(s))
  );
};

/** What a card asks for: the meaning, or the word for the other two sides. */
const answerOf = (word: ReviewWord, mode: LearnMode): string =>
  mode === "term" ? word.meaning : word.term;

const isVerb = (word: ReviewWord) => word.meaning.startsWith("to ");

/** The choices for a word, or none when `pool` has no wrong answer to offer.
 *  Words of its level, and verbs for a verb, come first, so the shape of an
 *  answer does not give it away. */
export function wordChoices(
  word: ReviewWord,
  mode: LearnMode,
  pool: readonly ReviewWord[],
  seed = "",
): Choice[] {
  const key = `${word.date}:${mode}:${seed}`;
  const right = answerOf(word, mode);
  const closeness = (o: ReviewWord) =>
    Number(o.level === word.level) + Number(isVerb(o) === isVerb(word));
  const wrong = byHash(
    pool.filter((o) => !alike(word, o)),
    (o) => `${key}:${o.date}`,
  )
    .sort((a, b) => closeness(b) - closeness(a))
    .map((o) => answerOf(o, mode));
  const picked = [...new Set(wrong)]
    .filter((text) => text !== right)
    .slice(0, WRONG_CHOICES);
  return picked.length ? deal(right, picked, key) : [];
}

/** The choices for a kana card, from the other cards of its script. */
export function kanaChoices(right: string, others: readonly string[]) {
  const wrong = byHash(
    [...new Set(others)].filter((text) => text !== right),
    (text) => `${right}:${text}`,
  ).slice(0, WRONG_CHOICES);
  return deal(right, wrong, right);
}

/** The kana a typed answer reads as, typed in kana or in romaji. */
const readingOf = (typed: string): string => {
  const { text, reading } = searchFor(typed);
  return (reading ?? text).replace(/[\s・]/g, "");
};

/** Whether what was typed is the word's reading. */
export const isReading = (typed: string, kana: string): boolean =>
  !!typed.trim() && readingOf(typed) === readingOf(kana);

/** Whether what was typed is a kana's sound: in Latin letters, in any common
 *  romaji (`shi` or `si`). を is also typed as it sounds, `o`. */
export const isSound = (typed: string, kana: string): boolean =>
  /^[a-z']+$/i.test(typed.trim()) &&
  (isReading(typed, kana) ||
    (readingOf(kana) === "を" && typed.trim().toLowerCase() === "o"));
