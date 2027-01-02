/**
 * What every HTTP route the server answers returns, and the limits it answers
 * them under, written once (the paths themselves are in `shared/routes.ts`).
 * The API chapter of the docs (`/docs/api`) reads this list, and
 * `test/server/docs-sync.test.ts` fails if it and the files under `server/api`
 * and `server/routes` disagree.
 *
 * Data-free, plain erasable TypeScript, importing only the other number
 * modules. `returns` is "markdown-light": `code` spans only.
 */
import {
  EXPLORE_PAGE_SIZE,
  MAX_EXPLORE_LIMIT,
  OG_HEIGHT,
  OG_WIDTH,
  RELATED_LIMIT,
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  REVIEW_NEW_PER_DAY,
  REVIEW_QUICK_LIMIT,
  REVIEW_SESSION_LIMIT,
  SITEMAP_RECENT_DAYS,
  STROKE_SQUARE,
} from "./limits";
import { CARD_DECKS, cardNoun, REVIEW_GRADE_IDS } from "./review";
import { ROUTES } from "./routes";
import { countWord } from "./count";
import {
  DEFAULT_EXPLORE_SORT,
  defaultSortFor,
  EXPLORE_SORT_IDS,
  FREQUENCY_IDS,
} from "./word-labels";
import { PITCH_KEY_IDS } from "./explore-query";

/** "`a`, `b` or `c`", as a filter names its choices. */
const choicesText = (ids: readonly string[]): string =>
  `${ids
    .slice(0, -1)
    .map((id) => `\`${id}\``)
    .join(", ")} or \`${ids[ids.length - 1]}\``;

/** `common`, `less` or `unlisted`. */
const FREQUENCY_TEXT = choicesText(FREQUENCY_IDS);
/** `heiban`, `atamadaka`, `nakadaka`, `odaka` or `unstated`. */
const PITCH_TEXT = choicesText(PITCH_KEY_IDS);
/** The sort ids, as EXPLORE_SORT_IDS lists them. */
const SORT_TEXT = choicesText(EXPLORE_SORT_IDS);

/** What the rate limiter allows one address, per window, and how many
 *  addresses it holds at once (`server/utils/rate-limit.ts`). */
export const RATE_LIMIT = {
  limit: 120,
  windowMs: 60_000,
  maxKeys: 10_000,
} as const;

/** How many days a browser keeps a `/audio` file (the background music). Not
 *  `immutable`: the file names are not hashed, so a changed track keeps its
 *  name and is fetched again once the week is up. */
export const AUDIO_CACHE_DAYS = 7;

/** The `cache-control` `nuxt.config.ts` sends with every `/audio` file. */
export const AUDIO_CACHE_CONTROL = `public, max-age=${AUDIO_CACHE_DAYS * 24 * 60 * 60}`;

/** The `cache-control` `nuxt.config.ts` sends with the icons and manifests in
 *  `public/`: a day, then the browser revalidates (the names are not hashed). */
export const PUBLIC_FILE_CACHE_CONTROL = "public, max-age=86400";

/** Sent with every response by `server/plugins/response-headers.ts`. The
 *  policy closes framing, `<base>`, forms and plugins, and lets a page load
 *  connections, images, fonts and sound only from this origin; scripts are
 *  closed by the page's own `<meta>` policy. The share image stays fetchable
 *  by crawlers. */
export const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "content-security-policy":
    "frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; connect-src 'self'; img-src 'self' data:; font-src 'self'; media-src 'self'; manifest-src 'self'; worker-src 'none'; frame-src 'none'",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
} as const;

/** The share image is the one file other sites may embed. */
export const SHARE_IMAGE_RESOURCE_POLICY = "cross-origin";

/** Sent only on an HTTPS request, so a plain-HTTP dev or preview server never
 *  pins a browser to HTTPS. A year, subdomains included. */
export const HSTS_HEADER = "max-age=31536000; includeSubDomains";

/** How long a shared cache keeps the page or answer of a day that has already
 *  passed. Its word cannot change; only the words listed beside it (related
 *  words) can, when a new one opens, so it may be a few weeks behind. A crawl of
 *  the whole archive then re-renders each page at most once a month. */
export const PAST_DAY_CACHE_DAYS = 30;

/** A day's share image never changes once the day has opened, so a shared
 *  cache keeps it as long as a past day's page; a browser keeps it a day. */
export const OG_CACHE_CONTROL = `public, max-age=86400, s-maxage=${PAST_DAY_CACHE_DAYS * 86_400}, stale-while-revalidate=86400`;

export interface ApiEndpoint {
  method: "GET" | "POST";
  path: string;
  /** The query string, as written in a URL. */
  query?: string;
  returns: string;
}

export const API_ENDPOINTS: readonly ApiEndpoint[] = [
  {
    method: "GET",
    path: ROUTES.dailyWord,
    query: "?date=YYYY-MM-DD or ?level=N5",
    returns:
      "One entry. With no date: today's word (the day in Japan), never an upcoming one; once every word has opened they start again from the first, with `repeated: true`. A future or invalid date is a `400`; a past date with no entry (or no word yet) is a `404`. With `level` (one of the JLPT levels) instead of a date, today's word is drawn from that level's open words by the date alone, the same for every reader; `level` with `date`, or an unknown level, is a `400`, and a level with no open word is a `404`.",
  },
  {
    method: "GET",
    path: ROUTES.parts,
    returns:
      "The parts index, `{ parts: [{ text, count, readings }] }`: every morpheme an open word's “Taken apart” row shows, most-used first.",
  },
  {
    method: "GET",
    path: ROUTES.part,
    query: "?text=日",
    returns:
      "One part with the open words that show it, grouped by the reading it has in each: `{ text, count, readings, alsoIn }`. Only days that have arrived count, so a part seen only in an upcoming word is a `404`. A missing or over-long `text` is a `400`; `text` is used as given, so one with spaces around it is not trimmed and matches no part (`404`).",
  },
  {
    method: "GET",
    path: ROUTES.kanji,
    returns:
      "The kanji index, `{ kanji: [{ char, count, grade?, shape? }] }`: every kanji an open word is written with, most-used first, with KANJIDIC2's school grade and the shape in it that the shape cards ask for.",
  },
  {
    method: "GET",
    path: ROUTES.kanjiDetail,
    query: "?char=日",
    returns:
      "KANJIDIC2's record of one kanji with the open words written with it: `{ char, strokeCount, grade?, freq?, on, kun, meanings, count, words, isPart, strokes?, components?, lookAlikes?, shape? }`, where each of `words` carries its JLPT `level` and, where one of its parts is the kanji read with a KANJIDIC2 reading of one kind, `readingKind` (`on` or `kun`), and `strokes` is KanjiVG's stroke paths in drawing order on a " +
      STROKE_SQUARE +
      " by " +
      STROKE_SQUARE +
      " square, left out when KanjiVG and KANJIDIC2 count the strokes differently, and `components` is the shapes KRADFILE lists it as containing, each with a few other open kanji that contain it, left out where it lists none. `lookAlikes` is the open kanji that share the most of those shapes, closest first, and `shape` the one the shape cards ask for, with the closest open kanji that do not contain it: `{ text, without }`. Only days that have arrived count, so a kanji used only by an upcoming word is a `404`. A missing value or more than one character is a `400`.",
  },
  {
    method: "GET",
    path: ROUTES.explore,
    query:
      "?q=&level=&stratum=&process=&pos=&frequency=&pitch=&part=&match=&sort=&limit=&offset=",
    returns:
      "The open words matching every filter, in the order `sort` gives (" +
      SORT_TEXT +
      "; left out, it is `" +
      defaultSortFor(true) +
      "` when `q` has text and `" +
      DEFAULT_EXPLORE_SORT +
      "` when it has none, and `" +
      defaultSortFor(true) +
      "` with no `q` reads as `" +
      DEFAULT_EXPLORE_SORT +
      "`): `{ filters, total, count, words, facets }`. Each of `words` has an `alsoRead` when other open words of its spelling are read otherwise. `count` is every match, but `words` holds only the first " +
      EXPLORE_PAGE_SIZE +
      " in that order unless `limit` asks for more, up to " +
      MAX_EXPLORE_LIMIT +
      " (a whole number from 1 to that maximum). `offset` skips that many of the sorted matches first (a whole number from 0; `count` stays the total), so a long list can be read in sets. Every filter is optional and an empty value means “no filter”; anything else invalid is a `400`. `level`, `stratum` (which also takes `unstated`), `process`, `pos` (a group such as `verb`), `frequency` (" +
      FREQUENCY_TEXT +
      ", from JMdict's priority codes) and `pitch` (" +
      PITCH_TEXT +
      ", the patterns of the accents the entry shows) take several comma-joined choices; `match=all` makes a word carry every process, part of speech and accent pattern chosen instead of any. Each facet counts the words the other filters leave.",
  },
  {
    method: "GET",
    path: ROUTES.patterns,
    returns:
      "Counts across the open words: `{ total, withParts, withBase, strata, levels, processes, pairs, combinations, rendaku, pitch, lengths, soundAlikes }`, the last three being the pitch accents split into patterns by layer, the mean length of the words by level, and the readings two or more words share (`{ readings, words, withAccents, toldApart, groups }`, the readings with the most words in `groups`).",
  },
  {
    method: "GET",
    path: ROUTES.related,
    query: "?date=YYYY-MM-DD",
    returns:
      "Up to " +
      countWord(RELATED_LIMIT) +
      " open words that resemble one entry (shared parts, processes or layer), closest first, each with what it shares; the words JMdict points the entry's sense at (`antonyms`, `seeAlso`), each with the open word it is where there is exactly one; and the open words with the same reading and another spelling, oldest first, each with its pitch accents (`soundAlikes`): `{ date, words, antonyms, seeAlso, soundAlikes }`. `date` is required; a future or malformed one is a `400`, a day with no entry a `404`.",
  },
  {
    method: "GET",
    path: ROUTES.catalogue,
    returns:
      "`{ first, last, total, open, coverage }`: the first and last day of the written catalogue, how many words it holds and how many have opened, and in `coverage` how many of the open words carry a layer, a pitch accent, example sentences, parts, processes and a quoted origin. The word range and the coverage table quoted in the docs come from this.",
  },
  {
    method: "GET",
    path: ROUTES.review,
    query: "?deck=word&level=N5 or ?deck=word&quick=1 or ?deck=word&revise=1",
    returns:
      "Your spaced-repetition reviews, never cached: a `404` when they are not set up, a `403` when you are not signed in. One deck at a time: `deck` is " +
      choicesText(CARD_DECKS) +
      ", the words when left out. `{ due, fresh, dueCount, heldNew, newPerDay, weak, sentences, mixUps, nextInDays, others, elsewhere, streak }`: the cards due today, oldest first (or, when more are due than one answer holds, those that would fade most by tomorrow), a kanji with some `words` written with it, the kanji it looks most like (`lookAlikes`) and a word to leave it out of (`gap`: `{ word, without }`, the look-alikes that do not fit there) (at most " +
      REVIEW_SESSION_LIMIT +
      "), and the day's new ones, up to " +
      CARD_DECKS.map(
        (deck) => `${REVIEW_NEW_PER_DAY[deck]} ${cardNoun(deck, 2)}`,
      ).join(", ") +
      " a day, of `level` (words), `grade` (kanji) or `script` (kana) when it is given. `newPerDay` is that number at the pace of the last days' answers, and `heldNew` how many new ones wait until the due ones fit in one answer. With `quick=1` it deals at most " +
      REVIEW_QUICK_LIMIT +
      " due cards and no new ones. With `revise=1` it deals the begun cards known least instead, `weak` of them. `sentences` holds, by day, an example sentence that a word can be left out of. `mixUps` holds, for each due card you do not know well yet, the wrong choices you last picked: `{ side, right, wrong, of? }`, `side` being the way the card asked and `of` what the wrong choice is the answer to. `others` holds other cards of the deck, for the wrong choices of a multiple-choice card, the words written like those asked among them, and `elsewhere` how many the other decks have left today. `streak` is the days studied in a row over every deck and the free flashcards, `{ days, longest, today, points, week }`, or `null` while the database cannot count them.",
  },
  {
    method: "GET",
    path: ROUTES.progress,
    returns:
      "What your saved answers add up to: `{ words, levels, kanji, kana, answers, studiedDays, days, due, nextDue, newLeft, recall, hard, streak, decks, practice }`, the words begun by how well they are known and by level, the distinct kanji (by school grade too) and kana of the reviewed words, with the kana not seen yet, the answers of the last " +
      PROGRESS_DAYS +
      " days, the words due in the next " +
      PROGRESS_AHEAD_DAYS +
      " and the first day due after today, the new words left today, how many of the last words asked on their day were remembered (`recall`, or `null` when that is not known), and the words forgotten most often with the days each stays away now. `decks` holds the same sums for the kanji's and the kana's own reviews, or `null` while the database lacks their tables. `streak` is the same as the reviews'. `practice` holds the answers on the free flashcards for each deck (`word`, `kanji`, `kana`) and by day, or `null` while the database lacks the table for them. The same `404` and `403` as the reviews, and never cached.",
  },
  {
    method: "POST",
    path: ROUTES.review,
    returns:
      "Saves your answer to one word, kanji or kana, sent as JSON: `{ id, deck, card, grade, known?, mixUp? }`, where `id` is a new UUID (a repeated one changes nothing), `card` is a word's day, a kanji of the open words or a kana, and `grade` is " +
      choicesText(REVIEW_GRADE_IDS) +
      ". `known: true` says a new card was known before it was shown, so a right answer puts it off for longer. `mixUp` is the wrong choice picked on a miss, as the reviews return it; one that cannot be read is left out and the answer still saved. Answers `{ card, again }`, `again` being whether the card is asked once more today. The same `404` and `403` as reading it.",
  },
  {
    method: "POST",
    path: ROUTES.undo,
    returns:
      "Takes back your last answer to a card, sent as JSON: `{ id }`, the id it was saved under. The card returns to where it stood before. Answers `{ undone }`, `false` when the card was answered again since, or the answer was saved before undoing was possible. The same `404` and `403` as the reviews.",
  },
  {
    method: "GET",
    path: ROUTES.practice,
    returns:
      "Whether the free flashcards may save: `{ date, answers }`, how many you gave today and the day that is in Japan. The Learn page asks it before it sends any answer. The same `404` and `403` as the reviews, and never cached.",
  },
  {
    method: "POST",
    path: ROUTES.practice,
    returns:
      "Saves your answer to one free flashcard, sent as JSON: `{ id, deck, card, knew, waited? }`, where `id` is a new UUID (a repeated one changes nothing), `deck` is " +
      choicesText(CARD_DECKS) +
      " and `card` is a word's day, a kanji of the open words or a kana. `waited` is for how many milliseconds the answer waited to be sent, so it counts for the day it was given. Answers `{ saved, date }`, `date` being that day in Japan. It never changes the review schedule. A card no deck holds is a `400`.",
  },
  {
    method: "GET",
    path: ROUTES.sitemap,
    returns:
      "Server route, not under `/api`. Lists the static pages, the newest " +
      SITEMAP_RECENT_DAYS +
      " open words and each part or kanji seen in more than one open word, never an upcoming day. URLs use `NUXT_PUBLIC_SITE_URL` when set, else the request's own origin.",
  },
  {
    method: "GET",
    path: ROUTES.shareImage,
    query: "?date=YYYY-MM-DD",
    returns:
      "Server route, not under `/api` (so `robots.txt` does not block link previews). The share image of one open word as a " +
      OG_WIDTH +
      " by " +
      OG_HEIGHT +
      " PNG. It shows the word, its reading, meaning, level, layer and headline, in the palette of its day's season. A future, malformed or unknown date is a `404`, so the image cannot reveal a word early. The page's Open Graph tags point here.",
  },
  {
    method: "GET",
    path: ROUTES.robots,
    returns:
      "Server route, not under `/api`. Disallows `/api/` and names the sitemap.",
  },
];
