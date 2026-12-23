import { onMounted, ref } from "vue";
import { useReviewsOn } from "./useReviews";
import { troubleOf, type ReviewTrouble } from "../utils/review-trouble";
import { ROUTES } from "~~/shared/routes";
import type { ApiResponse, ProgressPayload } from "~~/types/index";

/** What the owner's answers add up to. Fetched in the browser only, like the
 *  reviews, so the page's HTML holds nothing of the owner's; and not at all
 *  where no reviews are set up. */
export function useProgress() {
  const progress = ref<ProgressPayload | null>(null);
  const reviewsOn = useReviewsOn();
  const trouble = ref<ReviewTrouble | null>(reviewsOn.value ? null : "closed");
  const load = async () => {
    trouble.value = null;
    try {
      const { data } = await $fetch<ApiResponse<ProgressPayload>>(
        ROUTES.progress,
        { redirect: "error" },
      );
      progress.value = data;
    } catch (error) {
      trouble.value = troubleOf(error);
    }
  };
  onMounted(() => {
    if (reviewsOn.value) void load();
  });
  return { progress, trouble, load };
}
