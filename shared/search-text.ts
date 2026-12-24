/**
 * How a typed query is read, written once: folded to lower-case hiragana and,
 * when it is romaji, also as the kana it reads as. Explore's search (server)
 * and the kanji and parts filters (browser) share it. Not a server-only module:
 * it holds no word data.
 */
import { isRomaji, toHiragana, toRomaji } from "wanakana";
import { katakanaToHiragana } from "./japanese";

/** Lower-case, with katakana folded to hiragana, so ラジオ is found by らじお.
 *  The curly apostrophe a phone types is the straight one. */
export function foldForSearch(text: string): string {
  return katakanaToHiragana(text.normalize("NFKC").toLowerCase())
    .replace(/’/g, "'")
    .trim();
}

const VOWELS: Record<string, string> = {
  a: "あ",
  i: "い",
  u: "う",
  e: "え",
  o: "お",
};

/** Folded kana as romaji tells it apart: づ and ず are both `zu`, ぢ and じ both
 *  `ji`, and a long mark is its vowel again (コーヒー, `koohii`). A romaji search
 *  is matched against this and never against the spelling. */
export function soundOf(text: string): string {
  return foldForSearch(text)
    .replace(/づ/g, "ず")
    .replace(/ぢ/g, "じ")
    .replace(
      /(.)(ー+)/gu,
      (_, kana: string, marks: string) =>
        kana + (VOWELS[toRomaji(kana).slice(-1)] ?? "ー").repeat(marks.length),
    );
}

/** A romaji text as the kana it spells. `tch` is how Hepburn writes っち
 *  (`kotchi`); wanakana reads only `cch`. */
export const kanaOf = (text: string): string =>
  toHiragana(foldForSearch(text).replace(/tch/g, "cch"));

/** Romaji with its long vowels written out (`kōhī`, `koohii`). A long o is
 *  spelled おう or おお, so `o` says which one to read it as. */
export const longVowels = (typed: string, o: "oo" | "ou"): string =>
  foldForSearch(typed)
    .replace(/[āâ]/g, "aa")
    .replace(/[īî]/g, "ii")
    .replace(/[ūû]/g, "uu")
    .replace(/[ēê]/g, "ee")
    .replace(/[ōô]/g, o);

/** What a search looks for: the folded text, and, when the text is romaji
 *  (`taberu`), the kana it reads as (`たべる`), which is matched against the
 *  `soundOf` a reading only, so a romaji search finds a word by how it is read without
 *  matching kana inside an English meaning. A long o written with its mark
 *  (`tōkyō`) has a second one, with おう. */
export interface Search {
  text: string;
  reading?: string;
  readingOu?: string;
}

/** Whether a kana the search reads as passes `test`. */
export const readsAs = (
  { reading, readingOu }: Search,
  test: (reading: string) => boolean,
): boolean =>
  [reading, readingOu].some((kana) => kana !== undefined && test(kana));

/** The kana a romaji text reads as, if it comes out as kana whole: `x` or `tea.`
 *  leaves letters or marks behind, and then only the text itself is searched. */
const readingOf = (text: string): string | undefined => {
  const reading = isRomaji(text) ? soundOf(kanaOf(text)) : "";
  return /^[\p{sc=Hiragana}ー]+$/u.test(reading) ? reading : undefined;
};

export function searchFor(raw: string): Search {
  const text = foldForSearch(raw);
  if (!text) return { text };
  const reading = readingOf(longVowels(text, "oo"));
  if (!reading) return { text };
  return /[ōô]/.test(text)
    ? { text, reading, readingOu: readingOf(longVowels(text, "ou")) }
    : { text, reading };
}
