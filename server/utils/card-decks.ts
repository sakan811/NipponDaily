import { kanaCards } from "~~/app/data/kana-guide";
import { memoByDay } from "~~/shared/day-memo";
import { kanjiIndex } from "~~/shared/kanji";
import type { CardDeck } from "~~/shared/review";
import { openWords, todayJst } from "~~/shared/words";

/**
 * Every card each deck holds on a day, in the order new ones are met: the open
 * words by their days, the kanji they are written with, most used first, and
 * the kana of the guide in chart order. An answer to anything else is refused,
 * and a saved one is not counted.
 */
export const deckCards = memoByDay(
  (today: string): Record<CardDeck, readonly string[]> => ({
    word: openWords(today).map((e) => e.date),
    kanji: kanjiIndex(today).map((k) => k.char),
    kana: kanaCards().map((k) => k.kana),
  }),
  todayJst,
);

/** Whether a deck holds a card on `today`. */
export const deckHolds = (
  deck: CardDeck,
  card: string,
  today: string,
): boolean => deckCards(today)[deck].includes(card);
