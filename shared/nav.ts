/**
 * The app's sections, written once: the header's desktop links and phone menu,
 * the front page's map of the site and the sitemap read this list, so a section
 * renamed or added here reaches every place a reader looks for it. `summary`
 * says in a few words what a reader finds there, so the labels need no guessing.
 * Data-free and import-free, so the app may import it.
 */

/** Every section's path, by name: links and page metadata read it from here. */
export const SECTION_PATHS = {
  explore: "/explore",
  patterns: "/patterns",
  parts: "/parts",
  kanji: "/kanji",
  kana: "/kana",
  learn: "/learn",
  docs: "/docs",
} as const;

/** The path of a part's page. */
export const partPath = (text: string): string =>
  `${SECTION_PATHS.parts}/${encodeURIComponent(text)}`;

/** The path of a kanji's page. */
export const kanjiPath = (char: string): string =>
  `${SECTION_PATHS.kanji}/${encodeURIComponent(char)}`;

/** The front page: today's word. */
export const HOME_PATH = "/";

/** The Learn page's views, by name: the owner's reviews, where the server is
 *  set up for them, and the free practice everyone has: words, kanji and kana. */
export const LEARN_TODAY_PATH = `${SECTION_PATHS.learn}?view=today`;
export const LEARN_BROWSE_PATH = `${SECTION_PATHS.learn}?view=browse`;
export const KANJI_CARDS_PATH = `${SECTION_PATHS.learn}?view=kanji`;
export const KANA_CARDS_PATH = `${SECTION_PATHS.learn}?view=kana`;

/** What the owner's reviews add up to. Like the reviews, for the owner alone. */
export const PROGRESS_PATH = "/progress";

/** The progress page's views, as links: the plain address is all of them. */
export const PROGRESS_VIEWS = [
  { id: "all", label: "All", to: PROGRESS_PATH },
  { id: "words", label: "Words", to: `${PROGRESS_PATH}?view=words` },
  { id: "kanji", label: "Kanji", to: `${PROGRESS_PATH}?view=kanji` },
  { id: "kana", label: "Kana", to: `${PROGRESS_PATH}?view=kana` },
] as const;

/** The address a sign-in can stand in front of while the site stays open to
 *  everyone. It leads to the reviews. */
export const REVIEW_PATH = "/review";

export interface NavSection {
  to: string;
  label: string;
  /** A few words on what the section holds, shown under its label. */
  summary: string;
  icon: string;
}

/** In the order a learner meets them: find words, practise them, then look deeper. */
export const NAV_SECTIONS: readonly NavSection[] = [
  {
    to: SECTION_PATHS.explore,
    label: "Explore",
    summary: "Search and filter every word so far.",
    icon: "i-heroicons-magnifying-glass",
  },
  {
    to: SECTION_PATHS.learn,
    label: "Learn",
    summary: "Flashcards of the words, kanji and kana, at your level.",
    icon: "i-heroicons-rectangle-stack",
  },
  {
    to: SECTION_PATHS.kana,
    label: "Kana",
    summary: "Hiragana and katakana, the first thing to learn.",
    icon: "i-heroicons-academic-cap",
  },
  {
    to: SECTION_PATHS.patterns,
    label: "Patterns",
    summary: "What the words have in common, in numbers.",
    icon: "i-heroicons-chart-bar",
  },
  {
    to: SECTION_PATHS.parts,
    label: "Parts",
    summary: "The pieces words are built from.",
    icon: "i-heroicons-squares-2x2",
  },
  {
    to: SECTION_PATHS.kanji,
    label: "Kanji",
    summary: "The kanji the words use, and their readings.",
    icon: "i-heroicons-book-open",
  },
  {
    to: SECTION_PATHS.docs,
    label: "Docs",
    summary: "How the app works and where its facts come from.",
    icon: "i-heroicons-document-text",
  },
];

/** The sections the front page's map lists: all but the docs, which have their own section. */
export const SITE_MAP_SECTIONS: readonly NavSection[] = NAV_SECTIONS.filter(
  (s) => s.to !== SECTION_PATHS.docs,
);

/**
 * Whether `path` is in the section at `to`: the section's own page or any page
 * under it (`/kanji/日` is in `/kanji`). The router's active link cannot say
 * this, because a section's index and its detail pages are sibling routes.
 */
export const inSection = (path: string, to: string): boolean =>
  path === to || path.startsWith(`${to}/`);
