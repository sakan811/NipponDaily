import { z } from "zod";
import { ok } from "../utils/api-response";
import { deckCards } from "../utils/card-decks";
import { exploreFilterShape } from "../utils/explore-filters";
import { parseQuery } from "../utils/http-query";
import { requireOwner } from "../utils/review-access";
import { gapSentenceOf, reviewWordOf } from "../utils/review-word";
import {
  byFading,
  newCardsLeft,
  readMixUps,
  readPractice,
  readProgress,
  readState,
  unlessBehind,
} from "../utils/review-store";
import { weakCards } from "../utils/weak-cards";
import { KANA_SCRIPTS, kanaCards } from "~~/app/data/kana-guide";
import { KANJI_DECKS } from "~~/app/utils/learn";
import { lookAlikes } from "~~/app/utils/quiz";
import { byFrequency } from "~~/shared/explore";
import { distinctKanji } from "~~/shared/japanese";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { daysBetween } from "~~/shared/jst";
import {
  kanjiCard,
  kanjiGap,
  kanjiIndex,
  kanjiLookAlikes,
} from "~~/shared/kanji";
import {
  REVIEW_CHOICE_POOL,
  REVIEW_KANJI_WORDS,
  REVIEW_QUICK_LIMIT,
  REVIEW_SESSION_LIMIT,
  STREAK_HISTORY_DAYS,
} from "~~/shared/limits";
import {
  CARD_DECKS,
  newPerDay,
  reviewStage,
  type CardDeck,
} from "~~/shared/review";
import { streakOf } from "~~/shared/streak";
import { kanjiGradeGroup } from "~~/shared/word-labels";
import { entryForDate, openWords, todayJst } from "~~/shared/words";
import type { JlptLevel, ReviewItem, ReviewPayload } from "~~/types/index";

const reviewQuerySchema = z.object({
  deck: z.enum(CARD_DECKS).default("word"),
  level: exploreFilterShape.level,
  grade: z.enum(KANJI_DECKS.map((d) => d.id)).optional(),
  script: z.enum(KANA_SCRIPTS).optional(),
  revise: z.literal("1").optional(),
  quick: z.literal("1").optional(),
});
type Pick = z.output<typeof reviewQuerySchema>;

/** Up to a pool's worth of `list`, spread over all of it. */
function spread<T>(list: readonly T[]): T[] {
  const every = Math.max(1, Math.floor(list.length / REVIEW_CHOICE_POOL));
  return list.filter((_, i) => i % every === 0).slice(0, REVIEW_CHOICE_POOL);
}

/** The words already begun, by their days. */
type Begun = ReadonlySet<string>;

const byLevel = (a: { level: JlptLevel }, b: { level: JlptLevel }) =>
  JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level);

/** `list` with what `first` holds for at its head, the order kept in each. */
const ahead = <T>(list: readonly T[], first: (item: T) => boolean): T[] => [
  ...list.filter(first),
  ...list.filter((item) => !first(item)),
];

/** For each deck: the cards its new ones may come from, as the address picks
 *  them; a card as the page shows it; and other cards, not asked themselves,
 *  for the wrong choices. The page holds every kana, so none are sent. */
const DECKS: Record<
  CardDeck,
  {
    from: (pick: Pick, today: string, begun: Begun) => readonly string[];
    item: (card: string, today: string, begun: Begun) => ReviewItem | undefined;
    others: (asked: ReadonlySet<string>, today: string) => ReviewItem[];
  }
> = {
  word: {
    from: ({ level }, today) =>
      openWords(today)
        .filter((e) => !level || level.includes(e.level))
        // The easiest level first, and within each the words used most.
        .sort((a, b) => byLevel(a, b) || byFrequency(a, b))
        .map((e) => e.date),
    item: (date) => {
      const entry = entryForDate(date);
      return entry && reviewWordOf(entry);
    },
    others: (asked, today) => {
      const words = openWords(today);
      const levels = new Set(
        words.filter((e) => asked.has(e.date)).map((e) => e.level),
      );
      const free = words.filter((e) => !asked.has(e.date));
      // A word can be asked among those written like it, so they are sent for
      // it, whatever their level.
      const near = [...asked].flatMap((date) => {
        const word = entryForDate(date);
        return word ? lookAlikes(word, free) : [];
      });
      return [
        ...new Set([
          ...near,
          ...spread(free.filter((e) => levels.has(e.level))),
        ]),
      ].map(reviewWordOf);
    },
  },
  kanji: {
    // Those of the words already begun first, so one deck helps the other.
    from: ({ grade }, today, begun) => {
      const group = KANJI_DECKS.find((d) => d.id === grade)?.group;
      const met = new Set(
        [...begun].flatMap((date) =>
          distinctKanji(entryForDate(date)?.term ?? ""),
        ),
      );
      const kanji = kanjiIndex(today)
        .filter((k) => !group || kanjiGradeGroup(k.grade) === group)
        .map((k) => k.char);
      return ahead(kanji, (char) => met.has(char));
    },
    item: (char, today, begun) => {
      const card = kanjiCard(char, today);
      const written = openWords(today)
        .filter((e) => e.term.includes(char))
        .sort(byLevel);
      const words = ahead(written, (e) => begun.has(e.date)).map(reviewWordOf);
      const gap = kanjiGap(char, words, today);
      return (
        card && {
          ...card,
          words: words.slice(0, REVIEW_KANJI_WORDS),
          lookAlikes: kanjiLookAlikes(char, today),
          ...(gap && { gap }),
        }
      );
    },
    others: (asked, today) =>
      spread(kanjiIndex(today).filter((k) => !asked.has(k.char))).flatMap(
        (k) => kanjiCard(k.char, today) ?? [],
      ),
  },
  kana: {
    from: ({ script }) => kanaCards(script).map((k) => k.kana),
    item: (kana) => ({ kana }),
    others: () => [],
  },
};

/** Today's reviews of one deck. The level, school grade
 *  or script picks the new cards only: one already begun comes back whatever
 *  it is of. With `revise`, the deck's weakest cards instead, due or new ones
 *  left out. With `quick`, a few due cards and no new ones. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const pick = parseQuery(event, reviewQuerySchema);
  const { deck } = pick;
  const { from, item, others } = DECKS[deck];

  const today = todayJst();
  const cards = deckCards(today);
  /** Where a deck stands, and how many new cards it still brings in today. The
   *  answers so far only pace them, so they do not wait for their migration. */
  const standing = async (of: CardDeck) => {
    const [state, progress] = await Promise.all([
      readState(config, of, today),
      unlessBehind(readProgress(config, of, today)),
    ]);
    const perDay = newPerDay(of, progress?.days ?? [], today);
    return {
      state,
      progress,
      perDay,
      newLeft: newCardsLeft(state, cards[of].length, perDay),
    };
  };
  const [mine, practice, ...rest] = await Promise.all([
    standing(deck),
    unlessBehind(readPractice(config, today, STREAK_HISTORY_DAYS)),
    // How much the other decks hold, which does not wait for their migration.
    ...CARD_DECKS.filter((of) => of !== deck).map(
      async (of) => [of, await unlessBehind(standing(of))] as const,
    ),
  ]);
  const { state, progress } = mine;
  const weak = progress
    ? weakCards(deck, cards[deck], state.due, progress, practice)
    : [];
  const revise = !!pick.revise;
  const quick = !!pick.quick && !revise;
  const limit = quick ? REVIEW_QUICK_LIMIT : REVIEW_SESSION_LIMIT;
  // New cards wait for the set that ends the due ones.
  const held = state.dueCount > limit;
  const due = revise
    ? weak
    : (held ? await byFading(config, deck, state.due, today) : state.due).slice(
        0,
        limit,
      );
  // A card well known has settled what it was mixed up with.
  const settled = new Set(
    progress?.words
      .filter(([, days]) => reviewStage(days) === "known")
      .map(([card]) => card),
  );
  const mixUps = await readMixUps(
    config,
    deck,
    due.filter((card) => !settled.has(card)),
  );
  const seen = new Set(state.seen);
  const begun: Begun = new Set(
    deck === "word"
      ? state.seen
      : rest.find(([of]) => of === "word")?.[1]?.state.seen,
  );
  const joining = revise
    ? []
    : from(pick, today, begun)
        .filter((card) => !seen.has(card))
        .slice(0, mine.newLeft);
  const fresh = held || quick ? [] : joining;
  const items = (list: readonly string[]) =>
    list.flatMap((card) => item(card, today, begun) ?? []);
  const leftOf = (of?: Awaited<ReturnType<typeof standing>> | null) =>
    of ? of.state.dueCount + of.newLeft : undefined;
  const asked = new Set([...due, ...fresh]);

  const payload: ReviewPayload = {
    due: items(due),
    fresh: items(fresh),
    dueCount: revise ? due.length : state.dueCount,
    heldNew: joining.length - fresh.length,
    newPerDay: mine.perDay,
    weak: weak.length,
    sentences: Object.fromEntries(
      (deck === "word" ? [...asked] : []).flatMap((date) => {
        const entry = entryForDate(date);
        const sentence = entry && gapSentenceOf(entry, today);
        return sentence ? [[date, sentence]] : [];
      }),
    ),
    mixUps,
    nextInDays: state.nextDue ? daysBetween(today, state.nextDue) : undefined,
    others: others(asked, today),
    elsewhere: Object.fromEntries([
      ...rest.map(([of, other]) => [of, leftOf(other)]),
      // A revision is not of today's cards, so its own deck's are told too.
      ...(revise ? [[deck, leftOf(mine)]] : []),
    ]),
    streak:
      progress &&
      streakOf(
        [
          progress.days,
          ...rest.map(([, other]) => other?.progress?.days ?? []),
          practice?.days ?? [],
        ],
        today,
      ),
  };
  return ok(payload);
});
