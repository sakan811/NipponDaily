import { ok } from "../../utils/api-response";
import { deckCards } from "../../utils/card-decks";
import { requireOwner } from "../../utils/review-access";
import {
  newCardsLeft,
  readPractice,
  readProgress,
  readRecall,
  readState,
  unlessBehind,
  type PracticeState,
  type ProgressState,
} from "../../utils/review-store";
import { reviewWordOf } from "../../utils/review-word";
import {
  distinctHiragana,
  distinctKanji,
  distinctKatakana,
} from "~~/shared/japanese";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { addDays } from "~~/shared/jst";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_HARD_WORDS,
  STREAK_HISTORY_DAYS,
} from "~~/shared/limits";
import { kanjiIndex } from "~~/shared/kanji";
import {
  newPerDay,
  reviewStage,
  type CardDeck,
  type Recall,
  type ReviewStage,
} from "~~/shared/review";
import { streakOf } from "~~/shared/streak";
import { kanjiGradeGroup } from "~~/shared/word-labels";
import {
  entryForDate,
  openEntryForDate,
  openWords,
  todayJst,
} from "~~/shared/words";
import type {
  DayAnswers,
  DeckProgress,
  KanaCoverage,
  PracticeSummary,
  ProgressPayload,
  ScriptCoverage,
  WordEntry,
} from "~~/types/index";

type Spelt = Pick<WordEntry, "term" | "kana">;

/** The distinct characters of the open words, and of those begun and known. */
function charsIn(
  words: Record<keyof ScriptCoverage, readonly Spelt[]>,
  charsOf: (entry: Spelt) => string[],
) {
  const of = (list: readonly Spelt[]) => new Set(list.flatMap(charsOf));
  return {
    begun: of(words.begun),
    known: of(words.known),
    open: of(words.open),
  };
}
type Chars = ReturnType<typeof charsIn>;

const coverageOf = (
  { begun, known, open }: Chars,
  counts: (char: string) => boolean = () => true,
): ScriptCoverage => {
  const size = (chars: Set<string>) => [...chars].filter(counts).length;
  return { begun: size(begun), known: size(known), open: size(open) };
};

const kanaOf = (chars: Chars): KanaCoverage => ({
  ...coverageOf(chars),
  unseen: [...chars.open].filter((c) => !chars.begun.has(c)).sort(),
});

/** The database lists only the days with something in them. */
const everyDay = (days: readonly DayAnswers[], today: string): DayAnswers[] => {
  const answered = new Map(days.map((d) => [d.date, d]));
  return Array.from({ length: PROGRESS_DAYS }, (_, i) => {
    const date = addDays(today, i - PROGRESS_DAYS + 1);
    return answered.get(date) ?? { date, answers: 0, knew: 0 };
  });
};

type Session = Awaited<ReturnType<typeof readState>>;

/** Today's number is the reviews' own, so the two pages agree. */
const comingDays = (
  due: ProgressState["due"],
  { dueCount, lostDue }: Session,
  today: string,
) => {
  const waiting = new Map(due.map((d) => [d.date, d.count]));
  for (const date of lostDue)
    waiting.set(date, Math.max(0, (waiting.get(date) ?? 0) - 1));
  waiting.set(today, dueCount);
  return Array.from({ length: PROGRESS_AHEAD_DAYS }, (_, i) => {
    const date = addDays(today, i);
    return { date, count: waiting.get(date) ?? 0 };
  });
};

function progressOf(
  deck: "kanji" | "kana",
  state: ProgressState,
  session: Session,
  recall: Recall | null,
  today: string,
): DeckProgress {
  const held = new Set(deckCards(today)[deck]);
  const daysOf = new Map(state.words.filter(([card]) => held.has(card)));
  return {
    begun: daysOf.size,
    known: [...daysOf.values()].filter((d) => reviewStage(d) === "known")
      .length,
    open: held.size,
    answers: state.answers,
    days: everyDay(state.days, today),
    due: comingDays(state.due, session, today),
    nextDue: session.nextDue ?? undefined,
    newLeft: newCardsLeft(
      session,
      held.size,
      newPerDay(deck, state.days, today),
    ),
    recall,
    hard: state.hard
      .flatMap(({ date: text, times }) =>
        held.has(text) ? [{ text, times, days: daysOf.get(text) ?? 0 }] : [],
      )
      .slice(0, PROGRESS_HARD_WORDS),
  };
}

function practiceOf(
  state: PracticeState,
  today: string,
): ProgressPayload["practice"] {
  const of = (deck: CardDeck): PracticeSummary => {
    const held = new Set(deckCards(today)[deck]);
    const cards = state.cards.filter((c) => c[0] === deck && held.has(c[1]));
    const sum = (at: 2 | 3) => cards.reduce((n, c) => n + c[at], 0);
    const missed = cards.filter((c) => !c[4]);
    return {
      cards: cards.length,
      knewLast: cards.length - missed.length,
      answers: sum(2),
      knew: sum(3),
      missed: missed
        .slice(0, PROGRESS_HARD_WORDS)
        .map(([, card]) =>
          deck === "word"
            ? { text: entryForDate(card)!.term, date: card }
            : { text: card },
        ),
    };
  };
  return {
    word: of("word"),
    kanji: of("kanji"),
    kana: of("kana"),
    days: everyDay(state.days, today),
  };
}

/** What the saved answers add up to. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const today = todayJst();
  const deckOf = async (deck: "kanji" | "kana") => {
    const [state, session, recall] = await Promise.all([
      readProgress(config, deck, today),
      readState(config, deck, today),
      readRecall(config, deck),
    ]);
    return {
      days: state.days,
      sums: progressOf(deck, state, session, recall, today),
    };
  };
  const [state, session, recall, others, practice] = await Promise.all([
    readProgress(config, "word", today),
    readState(config, "word", today),
    readRecall(config, "word"),
    // The words' numbers do not wait for the later migrations.
    unlessBehind(Promise.all([deckOf("kanji"), deckOf("kana")])),
    unlessBehind(readPractice(config, today, STREAK_HISTORY_DAYS)),
  ]);

  const begun = state.words.flatMap(([date, days]) => {
    const entry = openEntryForDate(date, today);
    return entry ? [{ entry, level: entry.level, days }] : [];
  });
  const at = (stage: ReviewStage) =>
    begun.filter((w) => reviewStage(w.days) === stage);
  const known = at("known");
  const open = openWords(today);

  const words = {
    begun: begun.map((w) => w.entry),
    known: known.map((w) => w.entry),
    open,
  };
  const kanji = charsIn(words, (e) => distinctKanji(e.term));
  const groupOf = new Map(
    kanjiIndex(today).map((k) => [k.char, kanjiGradeGroup(k.grade)]),
  );
  const groups = [...new Set(groupOf.values())].sort((a, b) => a - b);
  const daysOf = new Map(state.words);

  const payload: ProgressPayload = {
    words: {
      begun: begun.length,
      learning: at("learning").length,
      growing: at("growing").length,
      known: known.length,
    },
    levels: JLPT_LEVELS.map((level) => ({
      level,
      begun: begun.filter((w) => w.level === level).length,
      known: known.filter((w) => w.level === level).length,
      open: open.filter((e) => e.level === level).length,
    })),
    kanji: {
      ...coverageOf(kanji),
      grades: groups.map((group) => ({
        group,
        ...coverageOf(kanji, (c) => groupOf.get(c) === group),
      })),
    },
    kana: {
      hiragana: kanaOf(
        charsIn(words, (e) => distinctHiragana(`${e.term}${e.kana}`)),
      ),
      katakana: kanaOf(
        charsIn(words, (e) => distinctKatakana(`${e.term}${e.kana}`)),
      ),
    },
    answers: state.answers,
    studiedDays: state.studiedDays,
    days: everyDay(state.days, today),
    due: comingDays(state.due, session, today),
    nextDue: session.nextDue ?? undefined,
    newLeft: newCardsLeft(
      session,
      open.length,
      newPerDay("word", state.days, today),
    ),
    recall,
    hard: state.hard
      .flatMap(({ date, times }) => {
        const entry = openEntryForDate(date, today);
        return entry
          ? [
              {
                word: reviewWordOf(entry),
                times,
                days: daysOf.get(date) ?? 0,
              },
            ]
          : [];
      })
      .slice(0, PROGRESS_HARD_WORDS),
    decks: others && { kanji: others[0].sums, kana: others[1].sums },
    streak: streakOf(
      [
        state.days,
        ...(others ?? []).map((deck) => deck.days),
        practice?.days ?? [],
      ],
      today,
    ),
    practice: practice && practiceOf(practice, today),
  };
  return ok(payload);
});
