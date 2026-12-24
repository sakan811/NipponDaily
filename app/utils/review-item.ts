import type { CardDeck } from "~~/shared/review";
import type {
  ReviewItem,
  ReviewKana,
  ReviewKanji,
  ReviewWord,
} from "~~/types/index";

/** Which deck a review card is of, told by what it holds. */
export const isWord = (item?: ReviewItem): item is ReviewWord =>
  !!item && "date" in item;
export const isKanji = (item?: ReviewItem): item is ReviewKanji =>
  !!item && "char" in item;
export const isKana = (item?: ReviewItem): item is ReviewKana =>
  !!item && !isWord(item) && !isKanji(item);

/** A card as its answer names it: a word's day, a kanji or a kana. */
export const cardOf = (item: ReviewItem): string =>
  isWord(item) ? item.date : isKanji(item) ? item.char : item.kana;

export const deckOf = (item: ReviewItem): CardDeck =>
  isWord(item) ? "word" : isKanji(item) ? "kanji" : "kana";
