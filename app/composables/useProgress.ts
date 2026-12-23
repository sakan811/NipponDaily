import { onMounted, onUnmounted, ref } from "vue";
import { useReviewsOn } from "./useReviews";
import { troubleOf, type ReviewTrouble } from "../utils/review-trouble";
import { ROUTES } from "~~/shared/routes";
import type { ApiResponse, ProgressPayload } from "~~/types/index";

/** What the owner's answers add up to. Fetched in the browser only, like the
 *  reviews, so the page's HTML holds nothing of the owner's; and not at all
 *  where no reviews are set up. Counted again when the reader comes back to
 *  the page, so one left open does not go on telling an earlier state. */
export function useProgress() {
  const progress = ref<ProgressPayload | null>(null);
  const reviewsOn = useReviewsOn();
  const trouble = ref<ReviewTrouble | null>(reviewsOn.value ? null : "closed");
  /** When the numbers on screen were counted, once a later count failed. */
  const staleSince = ref<Date | null>(null);
  let countedAt = new Date();
  /** The newest load; an older one that answers late is dropped. */
  let run = 0;

  const ask = async (failed: (why: ReviewTrouble) => void) => {
    const mine = ++run;
    try {
      const { data } = await $fetch<ApiResponse<ProgressPayload>>(
        ROUTES.progress,
        { redirect: "error" },
      );
      if (mine !== run) return;
      progress.value = data;
      countedAt = new Date();
      staleSince.value = null;
    } catch (error) {
      if (mine === run) failed(troubleOf(error));
    }
  };

  const load = async () => {
    trouble.value = null;
    await ask((why) => (trouble.value = why));
  };
  /** Counts again behind the numbers on screen, which stay if it fails, unless
   *  they are no longer this person's to see. */
  const refresh = () =>
    ask((why) => {
      if (why === "closed") {
        progress.value = null;
        trouble.value = why;
      } else staleSince.value = countedAt;
    });

  const onVisible = () => {
    if (document.visibilityState === "visible" && progress.value)
      void refresh();
  };
  onMounted(() => {
    if (reviewsOn.value) void load();
    document.addEventListener("visibilitychange", onVisible);
  });
  onUnmounted(() =>
    document.removeEventListener("visibilitychange", onVisible),
  );
  return { progress, trouble, staleSince, load, refresh };
}
