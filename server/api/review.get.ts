import { z } from "zod";
import { ok } from "../utils/api-response";
import { deckCards } from "../utils/card-decks";
import { exploreFilterShape } from "../utils/explore-filters";
import { parseQuery } from "../utils/http-query";
import { requireOwner } from "../utils/review-access";
import { reviewWordOf } from "../utils/review-word";
import { newCardsLeft, readState, unlessBehind } from "../utils/review-store";
import { KANA_SCRIPTS, kanaCards } from "~~/app/data/kana-guide";
import { KANJI_DECKS } from "~~/app/utils/learn";
import { daysBetween } from "~~/shared/jst";
import { kanjiCard, kanjiIndex } from "~~/shared/kanji";
import { REVIEW_CHOICE_POOL, REVIEW_SESSION_LIMIT } from "~~/shared/limits";
import { CARD_DECKS, type CardDeck } from "~~/shared/review";
import { kanjiGradeGroup } from "~~/shared/word-labels";
import { entryForDate, openWords, todayJst } from "~~/shared/words";
import type { ReviewItem, ReviewPayload } from "~~/types/index";

const reviewQuerySchema = z.object({
  deck: z.enum(CARD_DECKS).default("word"),
  level: exploreFilterShape.level,
  grade: z.enum(KANJI_DECKS.map((d) => d.id)).optional(),
  script: z.enum(KANA_SCRIPTS).optional(),
});
type Pick = z.output<typeof reviewQuerySchema>;

/** Up to a pool's worth of `list`, spread over all of it. */
function spread<T>(list: readonly T[]): T[] {
  const every = Math.max(1, Math.floor(list.length / REVIEW_CHOICE_POOL));
  return list.filter((_, i) => i % every === 0).slice(0, REVIEW_CHOICE_POOL);
}

/** For each deck: the cards its new ones may come from, as the address picks
 *  them; a card as the page shows it; and other cards, not asked themselves,
 *  for the wrong choices. The page holds every kana, so none are sent. */
const DECKS: Record<
  CardDeck,
  {
    from: (pick: Pick, today: string) => readonly string[];
    item: (card: string, today: string) => ReviewItem | undefined;
    others: (asked: ReadonlySet<string>, today: string) => ReviewItem[];
  }
> = {
  word: {
    from: ({ level }, today) =>
      openWords(today)
        .filter((e) => !level || level.includes(e.level))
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
      return spread(
        words.filter((e) => levels.has(e.level) && !asked.has(e.date)),
      ).map(reviewWordOf);
    },
  },
  kanji: {
    from: ({ grade }, today) => {
      const group = KANJI_DECKS.find((d) => d.id === grade)?.group;
      return kanjiIndex(today)
        .filter((k) => !group || kanjiGradeGroup(k.grade) === group)
        .map((k) => k.char);
    },
    item: kanjiCard,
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

/** Today's reviews of one deck, for the owner alone. The level, school grade
 *  or script picks the new cards only: one already begun comes back whatever
 *  it is of. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const pick = parseQuery(event, reviewQuerySchema);
  const { deck } = pick;
  const { from, item, others } = DECKS[deck];

  const today = todayJst();
  const cards = deckCards(today);
  const read = (of: CardDeck, limit: number) =>
    readState(config, of, today, limit);
  const [state, ...rest] = await Promise.all([
    read(deck, REVIEW_SESSION_LIMIT),
    // How much the other decks hold, which does not wait for their migration.
    ...CARD_DECKS.filter((of) => of !== deck).map(async (of) => {
      const other = await unlessBehind(read(of, 0));
      return [
        of,
        other
          ? other.dueCount + newCardsLeft(of, other, cards[of].length)
          : undefined,
      ] as const;
    }),
  ]);
  const seen = new Set(state.seen);
  const fresh = from(pick, today)
    .filter((card) => !seen.has(card))
    .slice(0, newCardsLeft(deck, state, cards[deck].length));
  const items = (list: readonly string[]) =>
    list.flatMap((card) => item(card, today) ?? []);

  const payload: ReviewPayload = {
    due: items(state.due),
    fresh: items(fresh),
    dueCount: state.dueCount,
    nextInDays: state.nextDue ? daysBetween(today, state.nextDue) : undefined,
    others: others(new Set([...state.due, ...fresh]), today),
    elsewhere: Object.fromEntries(rest),
  };
  return ok(payload);
});
