/**
 * How a typed query is read, written once: folded to lower-case hiragana and,
 * when it is romaji, also as the kana it reads as. Explore's search (server)
 * and the kanji and parts filters (browser) share it. Not a server-only module:
 * it holds no word data.
 */
import { isRomaji, toHiragana } from "wanakana";
import { katakanaToHiragana } from "./japanese";

/** Lower-case, with katakana folded to hiragana, so ラジオ is found by らじお. */
export function foldForSearch(text: string): string {
  return katakanaToHiragana(text.normalize("NFKC").toLowerCase()).trim();
}

/** What a search looks for: the folded text, and, when the text is romaji
 *  (`taberu`), the kana it reads as (`たべる`), which is matched against the
 *  reading only, so a romaji search finds a word by how it is read without
 *  matching kana inside an English meaning. */
export interface Search {
  text: string;
  reading?: string;
}

export function searchFor(raw: string): Search {
  const text = foldForSearch(raw);
  if (!text || !isRomaji(text)) return { text };
  const reading = toHiragana(text);
  // Only a reading that came out as kana whole is a reading: `x` or `tea.`
  // leaves letters or marks behind, and then only the text itself is searched.
  return /^[\p{sc=Hiragana}ー]+$/u.test(reading) ? { text, reading } : { text };
}
