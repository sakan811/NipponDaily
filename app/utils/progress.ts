/** How the progress page puts its numbers into words and widths. */
import { percentText } from "~~/shared/catalogue";
import { wordNoun } from "~~/shared/count";
import { PROGRESS_RECENT_DAYS } from "~~/shared/limits";
import type { ReviewStage } from "~~/shared/review";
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
  growing: "Growing",
  known: "Well known",
};

/** A day as "Dec 23"; its date is a day in Japan, so no time zone moves it. */
const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
export const dayLabel = (iso: string): string =>
  dayFormat.format(new Date(iso));

/** "6 answers, 5 remembered", or "no answers". */
export const answersText = ({
  answers,
  knew,
}: Omit<DayAnswers, "date">): string =>
  answers
    ? `${answers} ${answers === 1 ? "answer" : "answers"}, ${knew} remembered`
    : "no answers";

/** What is left to do today, as it stands: the words due (those overdue
 *  included) and the new ones; with neither, when the next word is due. */
export function nextStep({
  due,
  newLeft,
  nextDue,
}: Pick<ProgressPayload, "due" | "newLeft" | "nextDue">): {
  text: string;
  left: boolean;
} {
  const are = (n: number) => (n === 1 ? "is" : "are");
  const now = due[0]?.count ?? 0;
  const fresh = `${newLeft} new ${wordNoun(newLeft)}`;
  if (now)
    return {
      left: true,
      text: `${now} ${wordNoun(now)} ${are(now)} due today${newLeft ? `, and ${fresh} ${are(newLeft)} ready` : ""}.`,
    };
  if (newLeft)
    return {
      left: true,
      text: `Nothing is due today. ${fresh} ${are(newLeft)} ready.`,
    };
  const at = due.findIndex((d) => d.count > 0);
  const next = due[at];
  const when = next
    ? ` ${next.count} ${wordNoun(next.count)} ${are(next.count)} due ${at === 1 ? "tomorrow" : `on ${dayLabel(next.date)}`}.`
    : nextDue
      ? ` The next word is due on ${dayLabel(nextDue)}.`
      : "";
  return { left: false, text: `Nothing is left for today.${when}` };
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
