/**
 * The numbers the app's rules turn on, written once so the code that applies
 * them, the tests and the docs that state them all read the same value.
 * Data-free and import-free, so `app/`, `server/` and the node scripts can all
 * use it.
 */

/** The longest search text Explore accepts. */
export const MAX_QUERY_LENGTH = 50;

/** How many matches Explore lists at a time; "Show more" asks for another page.
 *  The list is every word that has opened, so it grows by one each day. */
export const EXPLORE_PAGE_SIZE = 50;

/** The most words one Explore request lists (`limit`), so a request cannot
 *  pull the whole list; a larger `limit` is a `400`. "Show more" stops here. */
export const MAX_EXPLORE_LIMIT = 500;

/** How many cards one set of the Learn page deals. A deck of more words is
 *  dealt in sets of this many, one per `?set=` (`/learn?level=N5&set=2`), so
 *  no word is out of reach and a page carries one set, not the whole list. */
export const LEARN_SET_SIZE = 100;

/** The longest part text the API accepts (the longest in the data is far shorter). */
export const MAX_PART_LENGTH = 12;

/** The longest card an answer may name: a word's day, `YYYY-MM-DD`; a kanji or
 *  a kana is shorter. The tables under `supabase/migrations/` hold a card to
 *  the same length (`test/server/single-source.test.ts` compares them). */
export const MAX_CARD_LENGTH = 10;

/** The longest text a saved mix-up may hold: a choice offered on a card. */
export const MAX_CHOICE_LENGTH = 300;

/** The longest an answer on a free card may have waited to be sent, in days. */
export const PRACTICE_WAIT_DAYS = 365;

/** The size of a word's share image, in pixels. */
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** How many of the newest open days the sitemap lists. */
export const SITEMAP_RECENT_DAYS = 60;

/** How many words the "More like this" row offers. */
export const RELATED_LIMIT = 6;

/** A shared part is a specific link; a shared process or layer counts for
 *  less the more words carry it (nearly every word is a compound). */
export const RELATED_PART_WEIGHT = 3;

/** Sharing a couple of very common tags (most words are compounds, many are
 *  borrowings) is not a resemblance, so a word needs this much in common to be
 *  offered at all: a part, or several tags that are rare between them. */
export const RELATED_MIN_SCORE = 1.5;

/** The most example sentences an entry carries. */
export const MAX_EXAMPLES = 2;

/** The side of the square KanjiVG draws every kanji on, which the stroke
 *  snapshot, the API and the page's viewBox all use. */
export const STROKE_SQUARE = 109;

/** Patterns lists sets of this many tags (processes plus the layer) up to the
 *  maximum; a pair is already listed on its own. */
export const PATTERN_MIN_COMBINATION = 3;
export const PATTERN_MAX_COMBINATION = 4;
/** How many example words a Patterns row carries. */
export const PATTERN_EXAMPLE_LIMIT = 3;

/** How many rows of a long Patterns list show before “Show all” opens the
 *  rest: the readings under each sound change, and the groups of words that
 *  sound the same. */
export const PATTERN_PREVIEW_ROWS = 3;
export const PATTERN_PREVIEW_GROUPS = 4;

/** How many readings Patterns lists among the words that sound the same. */
export const SOUND_ALIKE_GROUP_LIMIT = 12;

/** How many other kanji a kanji page names under each part it is built from. */
export const KANJI_ALSO_LIMIT = 8;

/** How many look-alikes a kanji is sent with, to draw wrong choices from: more
 *  than a card offers, since one that shares its meaning is passed over. */
export const KANJI_LOOK_ALIKE_LIMIT = 8;

/** The most answers a keyed day memo keeps (`memoByDayAndKey`), one per key
 *  (an entry, a kanji or a part) for the one day it holds. Past it the oldest
 *  key is dropped, so a client asking for every key cannot grow the memory
 *  without bound. */
export const KEYED_MEMO_MAX_KEYS = 1000;

/** The in-process response cache (`server/utils/response-cache.ts`) keeps at
 *  most this many pages and answers, and at most this many bytes of them (each
 *  stored plain and, past the minimum, compressed twice). Past either the least
 *  recently used goes first, so a client asking for endless query strings
 *  cannot grow the memory without bound. The bytes are few because memory is
 *  what the host is short of: a proxy or CDN in front holds its own copies, and
 *  a page pushed out is only rendered again. */
export const RESPONSE_CACHE_MAX_ENTRIES = 1000;
export const RESPONSE_CACHE_MAX_BYTES = 8 * 1024 * 1024;

/** A response larger than this is not cached at all, and one smaller than the
 *  minimum is stored but not compressed (the headers would cost as much). */
export const RESPONSE_CACHE_MAX_ENTRY_BYTES = 4 * 1024 * 1024;
export const RESPONSE_CACHE_MIN_COMPRESS_BYTES = 1024;

/** The share-image route (`server/routes/og.png.get.ts`) keeps the PNG of at
 *  most this many days in memory, the least recently asked for going first. A
 *  day's image never changes once the day has opened, so it needs no expiry. */
export const OG_IMAGE_CACHE_MAX_ENTRIES = 10;

/** How many share images one server instance draws a minute. Drawing one costs
 *  some four hundred milliseconds of CPU, and a CDN keeps each for a month, so a
 *  crawler asking for every day in turn would otherwise spend the host's CPU
 *  quota. Past it the route answers `429` with `Retry-After`; a link preview
 *  asks again. */
export const OG_RENDERS_PER_MINUTE = 12;

/** The newspaper-frequency ranks KANJIDIC2 gives a kanji run from 1 to this
 *  (scripts/lib/jmdict.mjs reads them as they come), so a page says "No. n of
 *  this". 2500 is KANJIDIC2's documented range; data/reference/kanji.json
 *  holds only the kanji the words use, so its highest rank (2497) is below it
 *  (test/server/docs-claims.test.ts checks none exceeds it). */
export const KANJI_FREQ_RANKS = 2500;

/** The year the project began, for the footer's copyright span (the first
 *  commit is 2025-10; data/words/ starts earlier, so it is not derived from it). */
export const FIRST_YEAR = 2025;

/** How many new cards of each deck the reviews bring in on one day. */
export const REVIEW_NEW_PER_DAY = { word: 10, kanji: 5, kana: 10 } as const;

/** Fewer new cards join while the last days' answers (`PROGRESS_RECENT_DAYS`)
 *  went badly: under a percentage remembered, this share of the day's new
 *  ones, the lowest first. Fewer answers than the least say nothing yet. */
export const REVIEW_PACE = [
  { under: 65, share: 0.25 },
  { under: 80, share: 0.5 },
] as const;
export const REVIEW_PACE_LEAST_ANSWERS = 20;

/** The days a card stays away fit the reader's own memory: they are set so that
 *  about this percentage is remembered when its day comes, judged by the last
 *  answers of the deck, and stretched or cut by no more than the bounds. */
export const REVIEW_RECALL_GOAL = 90;
export const REVIEW_RECALL_ANSWERS = 200;
export const REVIEW_RECALL_PACE = { least: 0.75, most: 1.25 } as const;

/** The most due cards one set of reviews deals, and the most a revision holds;
 *  the rest follow in the next set, the new ones after them. */
export const REVIEW_SESSION_LIMIT = 20;
/** The most due cards a quick review deals, with no new ones. */
export const REVIEW_QUICK_LIMIT = 5;

/** How many other cards come between a miss, or a new card just shown, and the
 *  same card again. */
export const REVIEW_RETRY_GAP = 4;

/** The words shown beside a reviewed kanji, those already begun first. */
export const REVIEW_KANJI_WORDS = 2;

/** The on'yomi, and the kun'yomi, a kanji's card shows before “more”. */
export const CARD_READINGS = 4;

/** The longest a reviewed word stays away, in days. */
export const REVIEW_MAX_INTERVAL_DAYS = 365;

/** The other words sent with the reviews, to draw wrong choices from. */
export const REVIEW_CHOICE_POOL = 60;

/** A reviewed word that stays away this many days is on its way, and from the
 *  second number on it counts as well known. */
export const REVIEW_GROWING_DAYS = 7;
export const REVIEW_KNOWN_DAYS = 21;

/** What the progress page looks at: days back, days ahead, and the words
 *  forgotten most often. */
export const PROGRESS_DAYS = 30;
export const PROGRESS_AHEAD_DAYS = 7;
/** The recent days it sums up, set beside as many before them. */
export const PROGRESS_RECENT_DAYS = 7;
export const PROGRESS_HARD_WORDS = 10;

/** The answers that make a day's goal. Any one answer keeps the streak. */
export const DAILY_GOAL = 20;
/** A streak forgives one missed day in this many. */
export const STREAK_REST_DAYS = 7;
/** How far back the days studied are read, for the streak and the points. */
export const STREAK_HISTORY_DAYS = 3660;
/** What an answer earns. A miss earns too: it was still practice. */
export const ANSWER_POINTS = { knew: 10, missed: 4 } as const;
/** The points from the first rank to the second; each rank takes that much
 *  more than the one before. */
export const RANK_POINTS = 100;
/** Right answers in a row worth a word of praise. */
export const RUN_PRAISED = 3;
