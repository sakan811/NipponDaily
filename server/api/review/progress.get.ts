import { ok } from "../../utils/api-response";
import { practiceCards } from "../../utils/practice-deck";
import { requireOwner } from "../../utils/review-access";
import {
  newWordsLeft,
  readPractice,
  readProgress,
  readState,
  type PracticeState,
} from "../../utils/review-store";
import { reviewWordOf } from "../../utils/review-word";
import {
  distinctHiragana,
  distinctKanji,
  distinctKatakana,
} from "~~/shared/japanese";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { addDays } from "~~/shared/jst";
import { REVIEW_DB_BEHIND } from "~~/shared/error-copy";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_HARD_WORDS,
} from "~~/shared/limits";
import { kanjiIndex } from "~~/shared/kanji";
import {
  reviewStage,
  type PracticeDeck,
  type ReviewStage,
} from "~~/shared/review";
import { kanjiGradeGroup } from "~~/shared/word-labels";
import { entryForDate, openWords, todayJst } from "~~/shared/words";
import type {
  DayAnswers,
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

function practiceOf(
  state: PracticeState,
  today: string,
): ProgressPayload["practice"] {
  const holds = practiceCards(today);
  const of = (deck: PracticeDeck): PracticeSummary => {
    const cards = state.cards.filter((c) => c[0] === deck && holds[deck](c[1]));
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

/** What the owner's saved answers add up to, for the owner alone. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const today = todayJst();
  const [state, session, practice] = await Promise.all([
    readProgress(config, today),
    readState(config, today, 0),
    // The reviews' numbers do not wait for the practice migration.
    readPractice(config, today, PROGRESS_DAYS).catch((error) => {
      if (error?.data?.reason === REVIEW_DB_BEHIND) return null;
      throw error;
    }),
  ]);

  const begun = state.words.flatMap(([date, days]) => {
    const entry = date <= today ? entryForDate(date) : undefined;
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

  const waiting = new Map(state.due.map((d) => [d.date, d.count]));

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
    due: Array.from({ length: PROGRESS_AHEAD_DAYS }, (_, i) => {
      const date = addDays(today, i);
      return { date, count: waiting.get(date) ?? 0 };
    }),
    nextDue: session.nextDue ?? undefined,
    newLeft: Math.min(
      newWordsLeft(session.introducedToday),
      open.length - begun.length,
    ),
    hard: state.hard.flatMap(({ date, times }) => {
      const entry = date <= today ? entryForDate(date) : undefined;
      return entry
        ? [
            {
              word: reviewWordOf(entry),
              times,
              days: daysOf.get(date) ?? 0,
            },
          ]
        : [];
    }),
    practice: practice && practiceOf(practice, today),
  };
  return ok(payload);
});
