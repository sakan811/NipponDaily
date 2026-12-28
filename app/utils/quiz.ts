import type { KanaCard } from "../data/kana-guide";
import type { KanaMode, LearnMode } from "./learn";
import {
  foldForSearch,
  longVowels,
  searchFor,
  soundOf,
  kanaOf,
} from "~~/shared/search-text";
import { distinctKanji } from "~~/shared/japanese";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { kanjiGradeGroup } from "~~/shared/word-labels";
import type { ReviewKanji, ReviewWord } from "~~/types/index";

/**
 * The questions of the flashcards' “Choose” and “Type” styles, built from what
 * the entries already say: the wrong choices are other words' own answers, and
 * a typed answer is compared with the entry's reading. No fact is added.
 */

/** One answer offered. */
export interface Choice {
  text: string;
  right: boolean;
  /** On a wrong one, what it is the answer to, to tell the two apart. */
  of?: string;
}
type Wrong = Required<Omit<Choice, "right">>;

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
const deal = (right: string, wrong: readonly Wrong[], seed: string): Choice[] =>
  byHash(
    [
      { text: right, right: true },
      ...wrong.map((w) => ({ ...w, right: false })),
    ],
    ({ text }) => `${seed}:place:${text}`,
  );

/** The first wrong choices, each text once and never the right one. */
const pickWrong = (wrong: readonly Wrong[], right: string): Wrong[] => {
  const byText = new Map<string, Wrong>();
  for (const w of wrong)
    if (w.text !== right && !byText.has(w.text)) byText.set(w.text, w);
  return [...byText.values()].slice(0, WRONG_CHOICES);
};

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

const levelsApart = (a: ReviewWord, b: ReviewWord) =>
  Math.abs(JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level));

/** The words of `pool` written with a kanji of `word`, nearest in level first:
 *  what it is most easily mixed up with, as many as a card offers. */
export function lookAlikes<T extends ReviewWord>(
  word: ReviewWord,
  pool: readonly T[],
): T[] {
  const mine = distinctKanji(word.term);
  if (!mine.length) return [];
  return byHash(
    pool.filter(
      (o) => mine.some((char) => o.term.includes(char)) && !alike(word, o),
    ),
    (o) => `${word.date}:${o.date}`,
  )
    .sort((a, b) => levelsApart(a, word) - levelsApart(b, word))
    .slice(0, WRONG_CHOICES);
}

/** The choices for a word, or none when `pool` has no wrong answer to offer.
 *  Words of its level, and verbs for a verb, come first, so the shape of an
 *  answer does not give it away. When the choices are words, those that share a
 *  kanji with it come before all, so it is read whole and not known by one. */
export function wordChoices(
  word: ReviewWord,
  mode: LearnMode,
  pool: readonly ReviewWord[],
  seed = "",
): Choice[] {
  const key = `${word.date}:${mode}:${seed}`;
  const right = answerOf(word, mode);
  const near = new Set(mode === "term" ? [] : lookAlikes(word, pool));
  const closeness = (o: ReviewWord) =>
    3 * Number(near.has(o)) +
    Number(o.level === word.level) +
    Number(isVerb(o) === isVerb(word));
  const wrong = byHash(
    pool.filter((o) => !alike(word, o)),
    (o) => `${key}:${o.date}`,
  )
    .sort((a, b) => closeness(b) - closeness(a))
    .map((o) => ({
      text: answerOf(o, mode),
      of: mode === "term" ? o.term : o.meaning,
    }));
  const picked = pickWrong(wrong, right);
  return picked.length ? deal(right, picked, key) : [];
}

/** The meanings of a kanji offered as one answer: its first few, as KANJIDIC2
 *  orders them, so a choice stays short. */
const SHOWN_MEANINGS = 3;
const meaningsOf = (kanji: ReviewKanji) =>
  kanji.meanings.slice(0, SHOWN_MEANINGS).join(", ");

/** The choices for a kanji's meaning, or none when it has no meaning or `pool`
 *  no wrong one. A kanji that shares a meaning is never offered as wrong; those
 *  of a near school grade come first. */
export function kanjiChoices(
  kanji: ReviewKanji,
  pool: readonly ReviewKanji[],
  seed = "",
): Choice[] {
  const key = `${kanji.char}:${seed}`;
  const mine = new Set(senses(kanji.meanings.join(",")));
  if (!mine.size) return [];
  const grade = kanjiGradeGroup(kanji.grade);
  const away = (o: ReviewKanji) => Math.abs(kanjiGradeGroup(o.grade) - grade);
  const wrong = byHash(
    pool.filter((o) => {
      const theirs = senses(o.meanings.join(","));
      return theirs.length > 0 && !theirs.some((s) => mine.has(s));
    }),
    (o) => `${key}:${o.char}`,
  )
    .sort((a, b) => away(a) - away(b))
    .map((o) => ({ text: meaningsOf(o), of: o.char }));
  const right = meaningsOf(kanji);
  const picked = pickWrong(wrong, right);
  return picked.length ? deal(right, picked, key) : [];
}

/** The choices for a kana card, from the other cards of its script. */
export function kanaCardChoices(
  card: KanaCard,
  mode: KanaMode,
  cards: readonly KanaCard[],
): Choice[] {
  const face = mode === "kana" ? "romaji" : "kana";
  const right = card[face];
  const others = cards
    .filter((c) => c.script === card.script)
    .map((c) => ({
      text: c[face],
      of: c[mode === "kana" ? "kana" : "romaji"],
    }));
  const wrong = byHash(others, ({ text }) => `${right}:${text}`);
  return deal(right, pickWrong(wrong, right), right);
}

const unspaced = (text: string): string => text.replace(/[\s・]/g, "");

/** Whether what was typed spells a reading. */
const spells = (typed: string, kana: string): boolean => {
  const { text, reading } = searchFor(longVowels(typed, "oo"));
  if (!text) return false;
  const spelled = unspaced(foldForSearch(kana));
  if (!reading) return unspaced(text) === spelled;
  // Each of these has a letter for each letter of the others, so they line up.
  const sound = unspaced(soundOf(kana));
  const typedKana = unspaced(kanaOf(text));
  const read = unspaced(reading);
  const readOu = unspaced(searchFor(longVowels(typed, "ou")).reading ?? "");
  return (
    read.length === sound.length &&
    [...sound].every(
      (letter, i) =>
        (letter === read[i] || letter === readOu[i]) &&
        (!"づぢ".includes(typedKana[i]!) || typedKana[i] === spelled[i]),
    )
  );
};

/** Marks a stored reading carries that are not said: the ～ of a prefix or
 *  suffix (～かい) and the brackets of a note (けっこん (する)). */
const UNSAID = /[~～〜()（）]/g;
const NOTE = /[(（][^)）]*[)）]/g;

/** `ti` and `di` are ち and ぢ in one romaji and ティ and ディ in another. Asked
 *  for a reading that has ティ or ディ, they are read as it is. */
const asLoan = (typed: string, kana: string): string =>
  /[てで]ぃ/.test(foldForSearch(kana))
    ? foldForSearch(typed).replace(/([td])(?=[iīî])/g, "$1h")
    : typed;

/** Whether what was typed is the word's reading: in kana as it is spelled, or
 *  in romaji as it sounds. `zu` is both ず and づ, but `du` names づ alone. The
 *  marks that are not said may be left out, and so may a bracketed note. */
export const isReading = (typed: string, kana: string): boolean => {
  const said = typed.replace(UNSAID, "");
  return [kana, kana.replace(NOTE, "")].some((reading) =>
    [said, asLoan(said, reading)].some((way) =>
      spells(way, reading.replace(UNSAID, "")),
    ),
  );
};

/** Whether what was typed is one of a kanji's readings, on or kun: a kun
 *  reading with its okurigana (what follows the dot) or without. */
export const isKanjiReading = (
  typed: string,
  { on, kun }: Pick<ReviewKanji, "on" | "kun">,
): boolean =>
  [...on, ...kun].some((reading) => {
    const bare = reading.replace(/-/g, "");
    return [bare.replace(".", ""), bare.split(".")[0]!].some((r) =>
      isReading(typed, r),
    );
  });

/** Whether what was typed is a kana's sound: in Latin letters, in any common
 *  romaji (`shi` or `si`). を is also typed as it sounds, `o`. */
export const isSound = (typed: string, kana: string): boolean =>
  /^[a-z']+$/i.test(typed.trim()) &&
  (isReading(typed, kana) ||
    (foldForSearch(kana) === "を" && typed.trim().toLowerCase() === "o"));
