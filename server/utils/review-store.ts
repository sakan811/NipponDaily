import { badGateway } from "./api-response";
import { deckCards } from "./card-decks";
import type { ReviewConfig } from "./review-access";
import { REVIEW_DB_BEHIND, REVIEW_KEY_REFUSED } from "~~/shared/error-copy";
import { jstDate } from "~~/shared/jst";
import {
  PROGRESS_AHEAD_DAYS,
  REVIEW_RECALL_ANSWERS,
  STREAK_HISTORY_DAYS,
} from "~~/shared/limits";
import {
  CARD_DECKS,
  PACED_REPS,
  fadingFirst,
  recallOf,
  type CardDeck,
  type Recall,
  type ReviewCard,
  type ReviewGrade,
} from "~~/shared/review";
import type { DayAnswers, SavedMixUp } from "~~/types/index";

/** How long the database may take to answer. */
const TIMEOUT_MS = 8000;

/** What `review_state` and `deck_review_state` answer
 *  (`supabase/migrations/`); a word is its day, a kanji or kana itself. */
export interface ReviewState {
  due: string[];
  dueCount: number;
  seen: string[];
  introducedToday: number;
  nextDue: string | null;
}

/** One request to the database's REST API with the server's secret key. A
 *  failure is logged by its status alone and answered as a `502`, which says
 *  when it was the key that was refused, or a function not there yet. */
async function ask<T>(
  config: ReviewConfig,
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  let status = 0;
  try {
    const response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        apikey: config.supabaseSecretKey,
        "content-type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    if (!response.ok) throw new Error(`status ${status}`);
    return (await response.json()) as T;
  } catch (error) {
    console.error("Review database:", (error as Error).message);
    if (status === 401 || status === 403)
      throw badGateway(
        "The review database refused the server's key.",
        REVIEW_KEY_REFUSED,
      );
    if (status === 404)
      throw badGateway(
        "The review database is behind this version.",
        REVIEW_DB_BEHIND,
      );
    throw badGateway("The review database did not answer.");
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((item) => typeof item === "string");

const isReviewState = (v: unknown): v is ReviewState =>
  isRecord(v) &&
  isStringArray(v.due) &&
  isFiniteNumber(v.dueCount) &&
  isStringArray(v.seen) &&
  isFiniteNumber(v.introducedToday) &&
  (v.nextDue === null || typeof v.nextDue === "string");

const isDayList = (v: unknown): v is DayAnswers[] =>
  Array.isArray(v) &&
  v.every(
    (d) =>
      isRecord(d) &&
      typeof d.date === "string" &&
      isFiniteNumber(d.answers) &&
      isFiniteNumber(d.knew),
  );

const isProgressState = (v: unknown): v is ProgressState =>
  isRecord(v) &&
  Array.isArray(v.words) &&
  v.words.every(
    (w) =>
      Array.isArray(w) &&
      w.length === 2 &&
      typeof w[0] === "string" &&
      isFiniteNumber(w[1]),
  ) &&
  isFiniteNumber(v.answers) &&
  isFiniteNumber(v.studiedDays) &&
  isDayList(v.days) &&
  Array.isArray(v.due) &&
  v.due.every(
    (d) => isRecord(d) && typeof d.date === "string" && isFiniteNumber(d.count),
  ) &&
  Array.isArray(v.hard) &&
  v.hard.every(
    (h) => isRecord(h) && typeof h.date === "string" && isFiniteNumber(h.times),
  );

const expectShape = <T>(
  path: string,
  value: unknown,
  check: (v: unknown) => v is T,
): T => {
  if (!check(value)) {
    console.error("Review database:", `unexpected payload from ${path}`);
    throw badGateway("The review database did not answer.");
  }
  return value;
};

/** How many new cards a deck of `size` still brings in today, at `perDay`. */
export const newCardsLeft = (
  state: Pick<ReviewState, "introducedToday" | "seen">,
  size: number,
  perDay: number,
): number =>
  Math.max(
    0,
    Math.min(perDay - state.introducedToday, size - state.seen.length),
  );

/** Asks a function that answers for the words, or its twin, which is told the
 *  deck, for the others. */
const askDeck = async <T>(
  config: ReviewConfig,
  deck: CardDeck,
  [words, others]: readonly [string, string],
  body: Record<string, unknown>,
  check: (v: unknown) => v is T,
): Promise<T> => {
  const path = `rpc/${deck === "word" ? words : others}`;
  return expectShape(
    path,
    await ask<unknown>(
      config,
      path,
      deck === "word" ? body : { p_deck: deck, ...body },
    ),
    check,
  );
};

/** More than any deck holds, so the database lists every due or missed card. */
const EVERY_CARD = 100_000;

interface LostCard {
  due_on: string;
  introduced_on: string;
}
const isDueList = (v: unknown): v is { due_on: string }[] =>
  Array.isArray(v) &&
  v.every((row) => isRecord(row) && typeof row.due_on === "string");
const isLostList = (v: unknown): v is LostCard[] =>
  isDueList(v) &&
  v.every(
    (row) => typeof (row as Partial<LostCard>).introduced_on === "string",
  );

/** What the database counted of the cards a deck no longer holds, and the day
 *  the next of the others is due. */
async function readLost(
  config: ReviewConfig,
  deck: CardDeck,
  cards: readonly string[],
  today: string,
) {
  const [table, name] =
    deck === "word"
      ? ["review_cards?", "word_date"]
      : [`deck_cards?deck=eq.${deck}&`, "card"];
  const list = `in.(${cards.map(encodeURIComponent).join(",")})`;
  const [lost, next] = await Promise.all([
    ask<unknown>(
      config,
      `${table}${name}=${list}&select=due_on,introduced_on`,
    ).then((rows) => expectShape("the lost cards", rows, isLostList)),
    ask<unknown>(
      config,
      `${table}${name}=not.${list}&due_on=gt.${today}&select=due_on&order=due_on&limit=1`,
    ).then((rows) => expectShape("the next card", rows, isDueList)),
  ]);
  return { lost, nextDue: next[0]?.due_on ?? null };
}

/** Where a deck's reviews stand today. A saved card the deck no longer holds
 *  (its word was taken out) can never be asked, so it is not counted; only the
 *  app knows what a deck holds, so the count is made here. `lostDue` has the
 *  days such cards are due, for a count by day to leave them out too. */
export const readState = async (
  config: ReviewConfig,
  deck: CardDeck,
  today: string,
): Promise<ReviewState & { lostDue: string[] }> => {
  const state = await askDeck(
    config,
    deck,
    ["review_state", "deck_review_state"],
    { p_today: today, p_limit: EVERY_CARD },
    isReviewState,
  );
  const held = new Set(deckCards(today)[deck]);
  const due = state.due.filter((card) => held.has(card));
  const gone = state.seen.filter((card) => !held.has(card));
  const { lost, nextDue } = gone.length
    ? await readLost(config, deck, gone, today)
    : { lost: [], nextDue: state.nextDue };
  return {
    introducedToday:
      state.introducedToday -
      lost.filter((card) => card.introduced_on === today).length,
    nextDue,
    lostDue: lost.map((card) => card.due_on),
    due,
    dueCount: due.length,
    seen: state.seen.filter((card) => held.has(card)),
  };
};

interface DueRow {
  card: string;
  due_on: string;
  interval_days: number;
}
const isDueRows = (v: unknown): v is DueRow[] =>
  isDueList(v) &&
  v.every(
    (row) =>
      typeof (row as Partial<DueRow>).card === "string" &&
      isFiniteNumber((row as Partial<DueRow>).interval_days),
  );

/** `due` with the cards that would fade most by tomorrow first. A card the
 *  database left out of a long list keeps its place after them, and so do all
 *  of them when it does not answer: the order is a help, not a need. */
export const byFading = async (
  config: ReviewConfig,
  deck: CardDeck,
  due: readonly string[],
  today: string,
): Promise<string[]> => {
  const path =
    deck === "word"
      ? "review_cards?select=card:word_date"
      : `deck_cards?deck=eq.${deck}&select=card`;
  const rows = await ask<unknown>(
    config,
    `${path},due_on,interval_days&due_on=lte.${today}&order=due_on`,
  )
    .then((answer) => expectShape("the due cards", answer, isDueRows))
    .catch(() => []);
  const waiting = new Set(due);
  const cards = rows
    .filter((row) => waiting.has(row.card))
    .map((row) => ({
      card: row.card,
      dueOn: row.due_on,
      intervalDays: row.interval_days,
    }));
  return [
    ...new Set([...fadingFirst(cards, today).map((c) => c.card), ...due]),
  ];
};

interface RecallRow {
  grade: string;
  reviewed_at: string;
  due_on: string;
  interval_days: number;
}
const isRecallRows = (v: unknown): v is RecallRow[] =>
  isDueList(v) &&
  v.every((row) => {
    const { grade, reviewed_at, interval_days } = row as Partial<RecallRow>;
    return (
      typeof grade === "string" &&
      typeof reviewed_at === "string" &&
      isFiniteNumber(interval_days)
    );
  });

/** How well a deck's cards are remembered after their days away, by the last
 *  answers that keep where their card stood before. Null when the database
 *  cannot x. */
export const readRecall = (
  config: ReviewConfig,
  deck: CardDeck,
): Promise<Recall | null> =>
  ask<unknown>(
    config,
    `${deck === "word" ? "review_log?" : `deck_log?deck=eq.${deck}&`}select=grade,reviewed_at,due_on:before->>due_on,interval_days:before->interval_days&before->reps=gte.${PACED_REPS}&order=reviewed_at.desc&limit=${REVIEW_RECALL_ANSWERS}`,
  )
    .then((rows) =>
      recallOf(
        expectShape("the last answers", rows, isRecallRows).map((row) => ({
          knew: row.grade !== "again",
          on: jstDate(new Date(row.reviewed_at)),
          dueOn: row.due_on,
          intervalDays: row.interval_days,
        })),
      ),
    )
    .catch(() => null);

/** Null instead of a failure while the database has yet to run the migration
 *  that brings what was asked for, so what it does have is still shown. */
export const unlessBehind = <T>(answer: Promise<T>): Promise<T | null> =>
  answer.catch((error) => {
    if (error?.data?.reason === REVIEW_DB_BEHIND) return null;
    throw error;
  });

/** What `review_progress` and `deck_review_progress` answer: a card is its id
 *  (a word's day, a kanji or a kana) and its interval. */
export interface ProgressState {
  words: [card: string, intervalDays: number][];
  answers: number;
  studiedDays: number;
  days: DayAnswers[];
  due: { date: string; count: number }[];
  hard: { date: string; times: number }[];
}

export const readProgress = (
  config: ReviewConfig,
  deck: CardDeck,
  today: string,
) =>
  askDeck(
    config,
    deck,
    ["review_progress", "deck_review_progress"],
    {
      p_today: today,
      p_days: STREAK_HISTORY_DAYS,
      p_ahead: PROGRESS_AHEAD_DAYS,
      p_hard: EVERY_CARD,
    },
    isProgressState,
  );

/** What `practice_progress` answers; the card answered last comes first. */
export interface PracticeState {
  days: DayAnswers[];
  cards: [
    deck: CardDeck,
    card: string,
    answers: number,
    knew: number,
    knewLast: boolean,
  ][];
}

const isPracticeState = (v: unknown): v is PracticeState =>
  isRecord(v) &&
  isDayList(v.days) &&
  Array.isArray(v.cards) &&
  v.cards.every(
    (c) =>
      Array.isArray(c) &&
      c.length === 5 &&
      CARD_DECKS.includes(c[0]) &&
      typeof c[1] === "string" &&
      isFiniteNumber(c[2]) &&
      isFiniteNumber(c[3]) &&
      typeof c[4] === "boolean",
  );

export const readPractice = async (
  config: ReviewConfig,
  today: string,
  days: number,
) =>
  expectShape(
    "rpc/practice_progress",
    await ask<unknown>(config, "rpc/practice_progress", {
      p_today: today,
      p_days: days,
    }),
    isPracticeState,
  );

/** Saves an answer on a free card, given now or at the time `given`; false when
 *  `id` was saved before. */
export const savePractice = (
  config: ReviewConfig,
  answer: { id: string; deck: CardDeck; card: string; knew: boolean },
  given?: Date,
) =>
  ask<boolean>(config, "rpc/record_practice", {
    p_id: answer.id,
    p_deck: answer.deck,
    p_card: answer.card,
    p_knew: answer.knew,
    ...(given && { p_answered_at: given.toISOString() }),
  });

/** Where a card stands, or undefined for one never answered. */
export async function readCard(
  config: ReviewConfig,
  deck: CardDeck,
  card: string,
): Promise<ReviewCard | undefined> {
  const [row] = await ask<
    {
      due_on: string;
      interval_days: number;
      ease: number;
      reps: number;
      lapses: number;
    }[]
  >(
    config,
    `${
      deck === "word"
        ? `review_cards?word_date=eq.${card}`
        : `deck_cards?deck=eq.${deck}&card=eq.${encodeURIComponent(card)}`
    }&select=due_on,interval_days,ease,reps,lapses`,
  );
  return (
    row && {
      dueOn: row.due_on,
      intervalDays: row.interval_days,
      ease: Number(row.ease),
      reps: row.reps,
      lapses: row.lapses,
    }
  );
}

/** Saves an answer with the card it leads to; false when `id` was saved before.
 *  A miss brings its mix-up, which is left out while the database has no place
 *  for it yet: the answer counts more. */
export async function saveReview(
  config: ReviewConfig,
  answer: {
    id: string;
    deck: CardDeck;
    card: string;
    grade: ReviewGrade;
    mixUp?: SavedMixUp;
  },
  card: ReviewCard,
  today: string,
): Promise<boolean> {
  const { mixUp, ...bare } = answer;
  const mixed = answer.grade === "again" && mixUp;
  const saved = ask<boolean>(
    config,
    `rpc/${answer.deck === "word" ? "record_review" : "record_deck_review"}`,
    {
      p_id: answer.id,
      ...(answer.deck === "word"
        ? { p_word_date: answer.card }
        : { p_deck: answer.deck, p_card: answer.card }),
      p_grade: answer.grade,
      p_today: today,
      p_due_on: card.dueOn,
      p_interval_days: card.intervalDays,
      p_ease: card.ease,
      p_reps: card.reps,
      p_lapses: card.lapses,
      ...(mixed && { p_mix_up: mixUp }),
    },
  );
  if (!mixed) return saved;
  return (await unlessBehind(saved)) ?? saveReview(config, bare, card, today);
}

interface MixUpRow {
  card: string;
  mix_up: SavedMixUp;
}
const isMixUpRows = (v: unknown): v is MixUpRow[] =>
  Array.isArray(v) &&
  v.every(
    (row) =>
      isRecord(row) &&
      typeof row.card === "string" &&
      isRecord(row.mix_up) &&
      [row.mix_up.side, row.mix_up.right, row.mix_up.wrong].every(
        (text) => typeof text === "string",
      ),
  );

/** The last mix-up of each of `cards` for each way it was asked. None when the
 *  database cannot tell: they are a help, not a need. */
export async function readMixUps(
  config: ReviewConfig,
  deck: CardDeck,
  cards: readonly string[],
): Promise<Record<string, SavedMixUp[]>> {
  if (!cards.length) return {};
  const [table, name] =
    deck === "word"
      ? ["review_log?", "word_date"]
      : [`deck_log?deck=eq.${deck}&`, "card"];
  const rows = await ask<unknown>(
    config,
    `${table}${name}=in.(${cards.map(encodeURIComponent).join(",")})&mix_up=not.is.null&select=card:${name},mix_up&order=reviewed_at.desc`,
  )
    .then((answer) => expectShape("the mix-ups", answer, isMixUpRows))
    .catch(() => []);
  const byCard: Record<string, SavedMixUp[]> = {};
  for (const { card, mix_up } of rows) {
    const kept = (byCard[card] ??= []);
    if (!kept.some((m) => m.side === mix_up.side)) kept.push(mix_up);
  }
  return byCard;
}

/** Takes an answer back; false when its card was answered again since, or it was
 *  saved before the database kept what to go back to. */
export const undoReview = (config: ReviewConfig, id: string) =>
  ask<boolean>(config, "rpc/undo_review", { p_id: id });
