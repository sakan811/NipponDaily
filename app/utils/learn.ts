/**
 * The flashcards' modes, for the Learn page and the kana cards: which side of a flashcard faces up, and the
 * question its front asks. Written once, so the page and the Learning chapter
 * name the same modes.
 */
export const LEARN_MODES = [
  { id: "term", label: "Word → meaning", prompt: "What does it mean?" },
  { id: "meaning", label: "Meaning → word", prompt: "Which word is it?" },
  { id: "reading", label: "Reading → word", prompt: "How is it written?" },
] as const;

export type LearnMode = (typeof LEARN_MODES)[number]["id"];

/** The kana cards' modes. */
export const KANA_MODES = [
  { id: "kana", label: "Kana → sound" },
  { id: "sound", label: "Sound → kana" },
] as const;

export type KanaMode = (typeof KANA_MODES)[number]["id"];

/** The kanji cards' modes. */
export const KANJI_MODES = [
  { id: "kanji", label: "Kanji → meaning" },
  { id: "meaning", label: "Meaning → kanji" },
] as const;

export type KanjiMode = (typeof KANJI_MODES)[number]["id"];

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
  mode: LearnMode,
  word: { term: string; kana: string },
): CardStyle =>
  style === "type" &&
  (mode === "reading" || (mode === "term" && word.term === word.kana))
    ? "choose"
    : style;

/** The question a word's card asks on its front. */
export const wordQuestion = (mode: LearnMode, asks: CardStyle): string =>
  asks === "type"
    ? "How is it read?"
    : LEARN_MODES.find((m) => m.id === mode)!.prompt;
