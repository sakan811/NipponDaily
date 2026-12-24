import { msUntilJstMidnight } from "~~/shared/jst";

/** The check runs this long after midnight in Japan: a timer can fire a moment
 *  early, and the check must land on the new day. */
const MIDNIGHT_SLACK_MS = 1000;

/**
 * Runs `check` at every midnight in Japan and whenever the tab becomes visible
 * again (a hidden tab's timers sleep, so a page left open overnight still turns
 * with the calendar). Returns a function that stops it.
 */
export function startDayCheck(check: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (): void => {
    timer = setTimeout(() => {
      check();
      arm();
    }, msUntilJstMidnight() + MIDNIGHT_SLACK_MS);
  };
  const onVisible = (): void => {
    if (document.visibilityState === "visible") check();
  };
  document.addEventListener("visibilitychange", onVisible);
  arm();
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
