/** How the progress page puts its numbers into words and widths. */
import { percentText } from "~~/shared/catalogue";
import { andList } from "~~/shared/count";
import {
  DAILY_GOAL,
  PROGRESS_RECENT_DAYS,
  REVIEW_RECALL_GOAL,
} from "~~/shared/limits";
import {
  cardNoun,
  recallPace,
  recallSays,
  reviewStage,
  type CardDeck,
  type Recall,
  type ReviewStage,
} from "~~/shared/review";
import type { Streak } from "~~/shared/streak";
import type {
  DayAnswers,
  PracticeSummary,
  ProgressPayload,
} from "~~/types/index";

/** `n` of `of` as a CSS length. */
export const share = (n: number, of: number): string =>
  `${of ? (100 * n) / of : 0}%`;
export const percent = (n: number, of: number): string =>
  percentText(n, of) || "0%";

export const STAGE_LABELS: Record<ReviewStage, string> = {
  learning: "Learning",
  growing: "Familiar",
  known: "Well known",
};

/** "3 times · well known": how often a card was forgotten, and how it stands. */
export const forgottenText = (times: number, days: number): string =>
  `${times === 1 ? "1 time" : `${times} times`} · ${STAGE_LABELS[reviewStage(days)].toLowerCase()}`;

/** What the memory of a deck is like after days away, and what that does to the
 *  days to come; nothing while there are too few answers to say. */
export function recallText(deck: CardDeck, recall?: Recall | null): string {
  if (!recall || !recallSays(recall)) return "";
  const pace = recallPace(recall);
  const effect =
    pace === 1
      ? "so they come back as planned"
      : `so they come back about ${Math.abs(Math.round(100 * (pace - 1)))}% ${pace > 1 ? "later" : "sooner"}`;
  return `Of the last ${recall.answers} ${cardNoun(deck, 2)} asked on their day, you remembered ${percent(recall.knew, recall.answers)}. The reviews aim for about ${REVIEW_RECALL_GOAL}%, ${effect}.`;
}

/** A day as "Dec 23"; its date is a day in Japan, so no time zone moves it. */
const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
export const dayLabel = (iso: string): string =>
  dayFormat.format(new Date(iso));

const weekdayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  timeZone: "UTC",
});
export const weekdayLabel = (iso: string): string =>
  weekdayFormat.format(new Date(iso));

export const daysText = (n: number): string =>
  `${n} ${n === 1 ? "day" : "days"}`;

export const streakText = ({ days }: Pick<Streak, "days">): string =>
  days ? `${days}-day streak` : "A streak starts with one answer";

/** "12 of 20 today", or that the goal is met. */
export const goalText = ({ today }: Pick<Streak, "today">): string =>
  today.answers >= DAILY_GOAL
    ? `Goal met, ${today.answers} today`
    : `${today.answers} of ${DAILY_GOAL} today`;

/** "6 answers, 5 remembered", or "no answers". */
export const answersText = ({
  answers,
  knew,
}: Omit<DayAnswers, "date">): string =>
  answers
    ? `${answers} ${answers === 1 ? "answer" : "answers"}, ${knew} remembered`
    : "no answers";

/** What one deck has left, today and on the days after it. */
type Ahead = Pick<ProgressPayload, "due" | "newLeft" | "nextDue"> & {
  deck: CardDeck;
};

/** The words' reviews and, where the database has a place for them, the
 *  kanji's and the kana's. */
export const everyDeck = (p: ProgressPayload) => [
  {
    deck: "word" as const,
    days: p.days,
    due: p.due,
    newLeft: p.newLeft,
    nextDue: p.nextDue,
  },
  ...(p.decks
    ? (["kanji", "kana"] as const).map((deck) => ({ deck, ...p.decks![deck] }))
    : []),
];

/** The answers of several lists of the same days, added up day by day. */
export const addDaysUp = (lists: readonly DayAnswers[][]): DayAnswers[] =>
  (lists[0] ?? []).map(({ date }, i) => ({
    date,
    answers: lists.reduce((n, list) => n + (list[i]?.answers ?? 0), 0),
    knew: lists.reduce((n, list) => n + (list[i]?.knew ?? 0), 0),
  }));

/** The cards due on each day, whatever their deck. */
export const addDueUp = (lists: readonly ProgressPayload["due"][]) =>
  (lists[0] ?? []).map(({ date }, i) => ({
    date,
    count: lists.reduce((n, list) => n + (list[i]?.count ?? 0), 0),
  }));

/** What is left to do today, as it stands: the cards due (those overdue
 *  included) and the new ones of each deck; with neither, when the next is
 *  due. `deck` is the first with something left. */
export function nextStep(decks: readonly Ahead[]): {
  text: string;
  deck?: CardDeck;
} {
  /** "2 words and 1 kanji are", or nothing for none. */
  const told = (count: (of: Ahead) => number, kind = "") => {
    const some = decks.filter((d) => count(d) > 0);
    if (!some.length) return "";
    const total = some.reduce((n, d) => n + count(d), 0);
    const list = some.map(
      (d) => `${count(d)} ${kind}${cardNoun(d.deck, count(d))}`,
    );
    return `${andList(list)} ${total === 1 ? "is" : "are"}`;
  };
  const now = told((d) => d.due[0]?.count ?? 0);
  const fresh = told((d) => d.newLeft, "new ");
  const deck = decks.find((d) => d.due[0]?.count || d.newLeft)?.deck;
  if (now)
    return {
      deck,
      text: `${now} due today${fresh ? `, and ${fresh} ready` : ""}.`,
    };
  if (fresh) return { deck, text: `Nothing is due today. ${fresh} ready.` };
  const days = addDueUp(decks.map((d) => d.due));
  const at = days.findIndex((d) => d.count > 0);
  const later = decks
    .filter((d) => d.nextDue)
    .sort((a, b) => a.nextDue!.localeCompare(b.nextDue!))[0];
  const when =
    at > 0
      ? ` ${told((d) => d.due[at]?.count ?? 0)} due ${at === 1 ? "tomorrow" : `on ${dayLabel(days[at]!.date)}`}.`
      : later
        ? ` The next ${cardNoun(later.deck, 1)} is due on ${dayLabel(later.nextDue!)}.`
        : "";
  return { text: `Nothing is left for today.${when}` };
}

interface Sum {
  answers: number;
  knew: number;
  studied: number;
}

/** The last days beside as many before them, so a number says which way it
 *  is going. */
export function recentStats(
  days: readonly DayAnswers[],
  practice?: readonly DayAnswers[],
) {
  const sum = (list: readonly DayAnswers[]) => ({
    answers: list.reduce((n, d) => n + d.answers, 0),
    knew: list.reduce((n, d) => n + d.knew, 0),
    studied: list.filter((d) => d.answers > 0).length,
  });
  const halves = (list: readonly DayAnswers[]) => [
    sum(list.slice(-PROGRESS_RECENT_DAYS)),
    sum(list.slice(-2 * PROGRESS_RECENT_DAYS, -PROGRESS_RECENT_DAYS)),
  ];
  const [now, before] = halves(days) as [Sum, Sum];
  const practised = practice && (halves(practice) as [Sum, Sum]);
  const rate = (of: Sum) => (of.answers ? percent(of.knew, of.answers) : "–");
  return [
    { label: "Reviews", value: String(now.answers), before: before.answers },
    { label: "Remembered", value: rate(now), before: rate(before) },
    {
      label: "Days studied",
      value: `${now.studied} of ${PROGRESS_RECENT_DAYS}`,
      before: before.studied,
    },
    ...(practised
      ? [
          {
            label: "Practice answers",
            value: String(practised[0].answers),
            before: practised[1].answers,
          },
        ]
      : []),
  ];
}

/** What one deck's free answers add up to, in short. */
export const practiceStats = (p: PracticeSummary) => [
  { label: "Different cards", value: String(p.cards) },
  { label: "Known last time", value: percent(p.knewLast, p.cards) },
  { label: "Answers", value: String(p.answers) },
  { label: "Remembered", value: percent(p.knew, p.answers) },
];
