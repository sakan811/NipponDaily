import { distinctHiragana, distinctKatakana } from "~~/shared/japanese";
import { kanjiIndex } from "~~/shared/kanji";
import type { PracticeDeck } from "~~/shared/review";
import { openWords } from "~~/shared/words";

/** The cards each free deck can hold on `today`: the open words by their days,
 *  the kanji they are written with, and any single kana. An answer to anything
 *  else is refused, and a saved one is not counted. */
export function practiceCards(
  today: string,
): Record<PracticeDeck, (card: string) => boolean> {
  const dates = new Set(openWords(today).map((e) => e.date));
  const kanji = new Set(kanjiIndex(today).map((k) => k.char));
  return {
    word: (card) => dates.has(card),
    kanji: (card) => kanji.has(card),
    kana: (card) =>
      [...distinctHiragana(card), ...distinctKatakana(card)].join("") === card,
  };
}
