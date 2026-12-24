import { onBeforeUnmount, onMounted } from "vue";
import { startDayCheck } from "../utils/day-check";
import { jstDate } from "~~/shared/jst";

/** A device's clock can run ahead of the server's, which then still gives the
 *  day before: ask again this long after, and this often at most. */
export const ASK_AGAIN_MS = 60_000;
export const ASK_AGAIN_TIMES = 5;

/** Calls `turned` when the date in Japan is no longer the one the page was
 *  opened on, so a page left open overnight does not pass yesterday's word for
 *  today's. A phone that wakes with no connection is given time to find one.
 *  `shown` is the day of what is on screen, as the server dated it: while that
 *  is behind, `turned` is called again. */
export function useNewDay(turned: () => void, shown?: () => string): void {
  let day = "";
  let asked = 0;
  let again: ReturnType<typeof setTimeout> | undefined;
  let stop: (() => void) | undefined;
  const check = (): void => {
    if (navigator.onLine === false) return;
    const today = jstDate();
    if (today !== day) {
      day = today;
      asked = 0;
    } else if (!shown || shown() >= today || asked >= ASK_AGAIN_TIMES) return;
    asked += 1;
    turned();
    if (!shown) return;
    clearTimeout(again);
    again = setTimeout(check, ASK_AGAIN_MS);
  };
  onMounted(() => {
    day = jstDate();
    const stopChecking = startDayCheck(check);
    window.addEventListener("online", check);
    stop = () => {
      clearTimeout(again);
      stopChecking();
      window.removeEventListener("online", check);
    };
    // The server may have drawn the page just before midnight.
    check();
  });
  onBeforeUnmount(() => stop?.());
}
