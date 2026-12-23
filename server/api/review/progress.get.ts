import { ok } from "../../utils/api-response";
import { requireOwner } from "../../utils/review-access";
import { readProgress } from "../../utils/review-store";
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
  REVIEW_GROWING_DAYS,
  REVIEW_KNOWN_DAYS,
} from "~~/shared/limits";
import { entryForDate, openWords, todayJst } from "~~/shared/words";
import type { ProgressPayload, ScriptCoverage } from "~~/types/index";

function coverageOf(
  openEntries: readonly { term: string; kana: string }[],
  begunEntries: readonly { term: string; kana: string }[],
  knownEntries: readonly { term: string; kana: string }[],
  charsOf: (entry: { term: string; kana: string }) => string[],
): ScriptCoverage {
  const openSet = new Set<string>();
  for (const e of openEntries) for (const c of charsOf(e)) openSet.add(c);
  const begunSet = new Set<string>();
  for (const e of begunEntries) for (const c of charsOf(e)) begunSet.add(c);
  const knownSet = new Set<string>();
  for (const e of knownEntries) for (const c of charsOf(e)) knownSet.add(c);
  return { begun: begunSet.size, known: knownSet.size, open: openSet.size };
}

/** What the owner's saved answers add up to, for the owner alone. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const today = todayJst();
  const state = await readProgress(config, today);

  const begun = state.words.flatMap(([date, days]) => {
    const entry = date <= today ? entryForDate(date) : undefined;
    return entry ? [{ entry, level: entry.level, days }] : [];
  });
  const known = begun.filter((w) => w.days >= REVIEW_KNOWN_DAYS);
  const learning = begun.filter((w) => w.days < REVIEW_GROWING_DAYS).length;
  const open = openWords(today);

  const begunEntries = begun.map((w) => w.entry);
  const knownEntries = known.map((w) => w.entry);

  // The database lists only the days with something in them.
  const answered = new Map(state.days.map((d) => [d.date, d]));
  const waiting = new Map(state.due.map((d) => [d.date, d.count]));

  const payload: ProgressPayload = {
    words: {
      begun: begun.length,
      learning,
      growing: begun.length - learning - known.length,
      known: known.length,
    },
    levels: JLPT_LEVELS.map((level) => ({
      level,
      begun: begun.filter((w) => w.level === level).length,
      known: known.filter((w) => w.level === level).length,
      open: open.filter((e) => e.level === level).length,
    })),
    kanji: coverageOf(open, begunEntries, knownEntries, (e) =>
      distinctKanji(e.term),
    ),
    kana: {
      hiragana: coverageOf(open, begunEntries, knownEntries, (e) =>
        distinctHiragana(`${e.term}${e.kana}`),
      ),
      katakana: coverageOf(open, begunEntries, knownEntries, (e) =>
        distinctKatakana(`${e.term}${e.kana}`),
      ),
    },
    answers: state.answers,
    studiedDays: state.studiedDays,
    days: Array.from({ length: PROGRESS_DAYS }, (_, i) => {
      const date = addDays(today, i - PROGRESS_DAYS + 1);
      return answered.get(date) ?? { date, answers: 0, knew: 0 };
    }),
    due: Array.from({ length: PROGRESS_AHEAD_DAYS }, (_, i) => {
      const date = addDays(today, i);
      return { date, count: waiting.get(date) ?? 0 };
    }),
    hard: state.hard.flatMap(({ date, times }) => {
      const entry = date <= today ? entryForDate(date) : undefined;
      return entry ? [{ word: reviewWordOf(entry), times }] : [];
    }),
  };
  return ok(payload);
});
