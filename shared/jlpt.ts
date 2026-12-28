/**
 * The JLPT levels the daily words are drawn from — mirrors shared/seasons.ts's
 * SEASON_IDS pattern. Easiest first.
 */
export const JLPT_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;

/** The JMdict and KANJIDIC2 snapshot of a level's pool words, relative to the
 *  repo root: `data/reference/n4-reference.json`. */
export const referenceFile = (level: string): string =>
  `data/reference/${level.toLowerCase()}-reference.json`;

/** Every level's snapshot as one glob: `data/reference/{n5,n4,n3,n2,n1}-reference.json`. */
export const REFERENCE_FILES = referenceFile(`{${JLPT_LEVELS.join(",")}}`);

/** "N5–N1": the levels as docs and pages name them. */
export const JLPT_RANGE = `${JLPT_LEVELS[0]}–${JLPT_LEVELS[JLPT_LEVELS.length - 1]}`;

/** Whether a query value names one of the levels (any other text is not one). */
export const isJlptLevel = (
  value: unknown,
): value is (typeof JLPT_LEVELS)[number] =>
  typeof value === "string" &&
  (JLPT_LEVELS as readonly string[]).includes(value);

/** How the test's vocabulary section asks, and at which levels, as the
 *  organisers list its items (`JLPT_ITEMS_URL` in `shared/sources.ts`). */
export const JLPT_VOCABULARY_ITEMS = [
  { id: "reading", asks: "how a word in kanji is read", levels: JLPT_LEVELS },
  {
    id: "orthography",
    asks: "how a word in kana is written",
    levels: ["N5", "N4", "N3", "N2"],
  },
  { id: "formation", asks: "how a word is formed", levels: ["N2"] },
  { id: "context", asks: "which word fits a sentence", levels: JLPT_LEVELS },
  {
    id: "paraphrase",
    asks: "which words mean nearly the same",
    levels: JLPT_LEVELS,
  },
  {
    id: "usage",
    asks: "which sentence uses a word rightly",
    levels: ["N4", "N3", "N2", "N1"],
  },
] as const satisfies readonly {
  id: string;
  asks: string;
  levels: readonly (typeof JLPT_LEVELS)[number][];
}[];

/** Whether the test asks a word of `level` in the way named. */
export const jlptAsks = (
  id: (typeof JLPT_VOCABULARY_ITEMS)[number]["id"],
  level: (typeof JLPT_LEVELS)[number],
): boolean =>
  JLPT_VOCABULARY_ITEMS.some(
    (item) =>
      item.id === id && (item.levels as readonly string[]).includes(level),
  );

/** What a JLPT level is, for a reader who has not met the test: the levels
 *  named from this list, so a new level cannot drift from the sentence. */
export const JLPT_NOTE = `The Japanese-Language Proficiency Test (JLPT) has five levels, from ${JLPT_LEVELS[0]}, the easiest, to ${JLPT_LEVELS[JLPT_LEVELS.length - 1]}, the hardest. The test publishes no official word lists, so a word's level here is the one the community JLPT lists give it.`;
