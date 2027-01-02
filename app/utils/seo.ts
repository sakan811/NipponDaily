import type { ExploreFilters, JlptLevel, WordEntry } from "~~/types/index";
import { queryFromFilters } from "~~/shared/explore-query";
import { ROUTES } from "~~/shared/routes";
import { LEARN_TODAY_PATH, SECTION_PATHS } from "~~/shared/nav";
import type { CardDeck } from "~~/shared/review";

/** Cuts `text` to at most `max` characters at a word boundary, with an ellipsis. */
export function truncate(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.—-]+$/, "")}…`;
}

/** The path to a word's share image (`GET /og.png`). */
export function shareImagePath(date: string): string {
  return `${ROUTES.shareImage}?date=${date}`;
}

/** The tab title for a word: the word, its reading, its meaning. */
export function wordTitle(entry: Pick<WordEntry, "term" | "kana" | "meaning">) {
  return `${entry.term} (${entry.kana}) — ${entry.meaning}`;
}

/** The search/preview snippet for a word. Only fields that are already on the
 *  page: the pool meaning, the parts (when shown) and the hand-written headline. */
export function wordDescription(
  entry: Pick<
    WordEntry,
    "term" | "kana" | "meaning" | "headline" | "morphemes"
  >,
): string {
  const parts = entry.morphemes.length
    ? ` Taken apart: ${entry.morphemes.map((m) => m.text).join(" + ")}.`
    : "";
  return truncate(
    `${entry.term} (${entry.kana}), ${entry.meaning}.${parts}${entry.headline ? ` ${entry.headline}` : ""}`,
  );
}

export { kanjiPath, partPath } from "~~/shared/nav";

/** The Explore page narrowed by `filters`, as a link. */
export function explorePath(filters: ExploreFilters): string {
  return `/explore?${new URLSearchParams(queryFromFilters(filters)).toString()}`;
}

/** The Learn page's flashcards drawn from the words `filters` match, as a link
 *  (`/learn?level=N5`). Explore's filters travel in the same format. Set 1 is
 *  the plain address; a later set is `&set=2`. */
export function learnPath(filters: ExploreFilters, set = 1): string {
  const query = new URLSearchParams({
    ...queryFromFilters(filters),
    ...(set > 1 ? { set: String(set) } : {}),
  }).toString();
  return query ? `${SECTION_PATHS.learn}?${query}` : SECTION_PATHS.learn;
}

/** What picks a deck's new cards in the reviews' address. */
const TODAY_PICKS: Record<CardDeck, string> = {
  word: "level",
  kanji: "grade",
  kana: "script",
};

/** The Learn page's reviews of a deck, with the level, school grade or script
 *  its new cards come from. The words are the plain address. */
export const todayPath = (deck: CardDeck, pick?: string): string =>
  [
    LEARN_TODAY_PATH,
    ...(deck === "word" ? [] : [`deck=${deck}`]),
    ...(pick ? [`${TODAY_PICKS[deck]}=${pick}`] : []),
  ].join("&");

/** A revision of the deck's weakest cards, whatever is due. */
export const revisePath = (deck: CardDeck): string =>
  `${todayPath(deck)}&revise=1`;

/** A few of the deck's due cards, with none that are new. */
export const quickPath = (deck: CardDeck): string =>
  `${todayPath(deck)}&quick=1`;

export const learnTodayPath = (level?: JlptLevel): string =>
  todayPath("word", level);
