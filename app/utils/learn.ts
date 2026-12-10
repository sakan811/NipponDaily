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
