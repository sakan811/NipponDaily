/**
 * How the app's text is written: how long a sentence may be, the words that
 * have a plainer one, and the terms that need explaining. The Development
 * chapter shows these lists, and `scripts/lib/wording.mjs` checks every text
 * against them. Data-free, so it is safe for `app/`.
 */

/** The most words a sentence may hold, by who reads it. */
export const SENTENCE_WORDS = {
  /** On a page, beside the thing it explains. */
  app: 25,
  /** The chapters of the docs written for a learner. */
  guide: 30,
  /** The other chapters and the README. */
  manual: 40,
} as const;

export type Surface = keyof typeof SENTENCE_WORDS;

/** Words with a plainer one. `not` is a pattern, so it covers the endings. */
export const PLAIN_WORDS: readonly {
  not: string;
  shown: string;
  say: string;
}[] = [
  { not: "overdue", shown: "overdue", say: "left over from earlier days" },
  { not: "verbatim", shown: "verbatim", say: "word for word" },
  { not: "via", shown: "via", say: "through, or from" },
  { not: "legible", shown: "legible", say: "easy to read" },
  { not: "paraphras(?:e[sd]?|ing)", shown: "paraphrase", say: "reword" },
  { not: "degraded", shown: "degraded", say: "what is missing or broken" },
  { not: "utili[sz](?:e[sd]?|ing)", shown: "utilise", say: "use" },
  { not: "in order to", shown: "in order to", say: "to" },
  { not: "prior to", shown: "prior to", say: "before" },
  { not: "subsequent(?:ly)?", shown: "subsequent", say: "later, or next" },
  { not: "respectively", shown: "respectively", say: "say which is which" },
  { not: "regarding", shown: "regarding", say: "about" },
  { not: "(?:thus|hence|therefore)", shown: "thus, therefore", say: "so" },
  { not: "whilst", shown: "whilst", say: "while" },
  { not: "aforementioned", shown: "aforementioned", say: "name it again" },
];

/** Terms a learner may not know. Text for a learner explains one, in or beside
 *  brackets, where a page or a chapter first uses it, or says it plainly. */
export const HARD_TERMS: readonly {
  term: string;
  pattern: string;
  plain: string;
}[] = [
  { term: "mora", pattern: "mora(?:e|s)?", plain: "beat" },
  { term: "morpheme", pattern: "morphemes?", plain: "meaningful part" },
  {
    term: "okurigana",
    pattern: "okurigana",
    plain: "the kana written after a kanji to finish the word",
  },
  {
    term: "rendaku",
    pattern: "rendaku",
    plain: "the second part's first sound turns voiced, as k to g",
  },
  {
    term: "ateji",
    pattern: "ateji",
    plain: "kanji chosen for their sound or sense after the word existed",
  },
  { term: "headword", pattern: "headwords?", plain: "the word" },
  { term: "gloss", pattern: "gloss(?:es)?", plain: "short meaning" },
  { term: "register", pattern: "register", plain: "how the word is used" },
];
