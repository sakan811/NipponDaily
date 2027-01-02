import {
  KANA_CARDS_PATH,
  KANJI_CARDS_PATH,
  LEARN_BROWSE_PATH,
} from "~~/shared/nav";
import type { CardDeck } from "~~/shared/review";
import {
  KANJI_PRIMARY_GRADES,
  KANJI_UNGRADED_GROUP,
  kanjiGradeGroup,
} from "~~/shared/word-labels";

/**
 * The flashcards' modes, for the Learn page and the kana cards: which side of a flashcard faces up, and the
 * question its front asks. Written once, so the page and the Learning chapter
 * name the same modes.
 */
export const LEARN_MODES = [
  { id: "term", label: "Word → meaning", prompt: "What does it mean?" },
  { id: "kana", label: "Word → reading", prompt: "How is it read?" },
  { id: "meaning", label: "Meaning → word", prompt: "Which word is it?" },
  { id: "reading", label: "Reading → word", prompt: "How is it written?" },
] as const;

export type LearnMode = (typeof LEARN_MODES)[number]["id"];

/** How a word's card asks: by a side of it or, in the reviews alone, by a
 *  sentence with a gap for it (`gap`), by its meaning among those of words
 *  written like it (`alike`), or by its reading put together from kana
 *  (`tiles`). */
export type WordSide = LearnMode | "gap" | "alike" | "tiles";

/** The side of the word that faces up when a review asks in one of its own
 *  ways, for the ones that show a side. */
export const faceOf = (mode: Exclude<WordSide, "gap">): LearnMode =>
  mode === "alike" ? "term" : mode === "tiles" ? "kana" : mode;

/** Whether a mode turns on the reading, so a word in kana alone is left out. */
export const needsKanji = (mode: WordSide): boolean =>
  mode === "reading" || mode === "kana";

/** The kana cards' modes. */
export const KANA_MODES = [
  { id: "kana", label: "Kana → sound" },
  { id: "sound", label: "Sound → kana" },
] as const;

export type KanaMode = (typeof KANA_MODES)[number]["id"];

/** The kanji cards' modes. The first two only turn; the others offer choices. */
export const KANJI_MODES = [
  {
    id: "kanji",
    label: "Kanji → meaning",
    prompt: "What does this kanji mean?",
  },
  { id: "meaning", label: "Meaning → kanji", prompt: "Which kanji is it?" },
  { id: "alike", label: "Look-alikes", prompt: "Which kanji is it?" },
  {
    id: "shape",
    label: "Shape → kanji",
    prompt: "Which kanji contains this shape?",
  },
] as const;

export type KanjiMode = (typeof KANJI_MODES)[number]["id"];

/** How a review asks for a kanji, and for a kana. */
export type KanjiSide = "kanji" | "alike" | "reading" | "gap";
export type KanaSide = KanaMode | "alike" | "pair";

/** The ways the reader can have the reviews of each deck ask. “Mixed” asks
 *  each card in one of the ways it has, another one each day; the others ask
 *  every card that way, where the card has what it takes. */
export const MIXED = { id: "mixed", label: "Mixed" } as const;
export const WORD_WAYS = [
  MIXED,
  ...LEARN_MODES,
  { id: "alike", label: "Look-alikes" },
  { id: "tiles", label: "Kana tiles" },
  { id: "gap", label: "Sentence gap" },
] as const satisfies readonly { id: WordSide | "mixed"; label: string }[];
export const KANJI_WAYS = [
  MIXED,
  {
    id: "kanji",
    label: "Kanji → meaning",
    prompt: "What does this kanji mean?",
  },
  { id: "alike", label: "Look-alikes", prompt: "Which kanji is it?" },
  {
    id: "reading",
    label: "Kanji → reading",
    prompt: "Which is a reading of it?",
  },
  { id: "gap", label: "Word gap", prompt: "Which kanji completes the word?" },
] as const;
export const KANA_WAYS = [
  MIXED,
  { id: "kana", label: "Kana → sound", prompt: "How does it sound?" },
  { id: "sound", label: "Sound → kana", prompt: "Which kana is it?" },
  { id: "alike", label: "Look-alikes", prompt: "Which kana is it?" },
  {
    id: "pair",
    label: "Script pairs",
    prompt: "Which is the same sound?",
  },
] as const;
export const REVIEW_WAYS: Record<
  CardDeck,
  readonly { id: ReviewWay; label: string; prompt?: string }[]
> = { word: WORD_WAYS, kanji: KANJI_WAYS, kana: KANA_WAYS };
export type ReviewWay = WordSide | KanjiSide | KanaSide | "mixed";
/** The way any card of a deck can be asked. */
export const PLAIN_WAY = {
  word: "term",
  kanji: "kanji",
  kana: "kana",
} as const satisfies Record<CardDeck, ReviewWay>;

/** The question a kanji's or a kana's review asks on its front. */
export const cardQuestion = (deck: "kanji" | "kana", side: ReviewWay): string =>
  REVIEW_WAYS[deck].find((w) => w.id === side)?.prompt ?? "";

/** A deck for each group of the kanji index, with its address; `numbered` is a
 *  primary grade, whose label is the number alone. */
export const KANJI_DECKS: readonly {
  id: string;
  label: string;
  to: string;
  group?: number;
  numbered?: boolean;
}[] = [
  { id: "all", label: "All", to: KANJI_CARDS_PATH },
  ...[
    ...KANJI_PRIMARY_GRADES.map((grade) => ({
      id: String(grade),
      label: String(grade),
      group: grade,
      numbered: true,
    })),
    { id: "8", label: "Secondary", group: 8 },
    { id: "9", label: "Names", group: 9 },
    { id: "other", label: "Ungraded", group: KANJI_UNGRADED_GROUP },
  ].map((deck) => ({ ...deck, to: `${KANJI_CARDS_PATH}&grade=${deck.id}` })),
];

/** The short name of the deck a school grade is dealt in: “Grade 1”, “Names”. */
export const kanjiDeckName = (grade: number): string => {
  const deck = KANJI_DECKS.find((d) => d.group === kanjiGradeGroup(grade));
  return deck?.numbered ? `Grade ${deck.label}` : (deck?.label ?? "");
};

/** What each deck is called, and where its free cards are. */
export const DECK_INFO: Record<CardDeck, { label: string; free: string }> = {
  word: { label: "Words", free: LEARN_BROWSE_PATH },
  kanji: { label: "Kanji", free: KANJI_CARDS_PATH },
  kana: { label: "Kana", free: KANA_CARDS_PATH },
};

/** How a card asks for its answer. */
export const CARD_STYLES = [
  { id: "choose", label: "Choose" },
  { id: "type", label: "Type" },
  { id: "flip", label: "Flip" },
] as const;

export type CardStyle = (typeof CARD_STYLES)[number]["id"];

/** The style a word's card asks in. Typing asks for the reading, so a card that
 *  shows the reading (a word in kana alone, or the reading face up) offers
 *  choices instead. */
export const wordStyle = (
  style: CardStyle,
  mode: WordSide,
  word: { term: string; kana: string },
): CardStyle =>
  style === "type" &&
  (mode === "reading" ||
    mode === "gap" ||
    mode === "alike" ||
    (mode === "term" && word.term === word.kana))
    ? "choose"
    : style;

/** The question a word's card asks on its front. */
export const wordQuestion = (mode: WordSide, asks: CardStyle): string =>
  mode === "gap"
    ? "Which word fits?"
    : asks === "type"
      ? "How is it read?"
      : mode === "tiles" && asks === "choose"
        ? "Put its reading together"
        : LEARN_MODES.find((m) => m.id === faceOf(mode))!.prompt;
