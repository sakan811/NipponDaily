import { ok } from "../../utils/api-response";
import { requireOwner } from "../../utils/review-access";
import { readProgress } from "../../utils/review-store";
import { reviewWordOf } from "../../utils/review-word";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { addDays } from "~~/shared/jst";
import {
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  REVIEW_GROWING_DAYS,
  REVIEW_KNOWN_DAYS,
} from "~~/shared/limits";
import { entryForDate, openWords, todayJst } from "~~/shared/words";
import type { ProgressPayload } from "~~/types/index";

/** What the owner's saved answers add up to, for the owner alone. */
export default defineEventHandler(async (event) => {
  const config = await requireOwner(event);
  const today = todayJst();
  const state = await readProgress(config, today);

  const begun = state.words.flatMap(([date, days]) => {
    const level = entryForDate(date)?.level;
    return level ? [{ level, days }] : [];
  });
  const known = begun.filter((w) => w.days >= REVIEW_KNOWN_DAYS);
  const learning = begun.filter((w) => w.days < REVIEW_GROWING_DAYS).length;
  const open = openWords(today);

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
      const entry = entryForDate(date);
      return entry ? [{ word: reviewWordOf(entry), times }] : [];
    }),
  };
  return ok(payload);
});
