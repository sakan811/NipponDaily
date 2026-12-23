import { reviewConfigOf } from "../utils/review-access";

/** Tells the pages whether the owner's reviews are set up (`useReviewsOn`):
 *  a yes or no about the server, never a setting itself. */
export default defineEventHandler((event) => {
  event.context.reviewsOn = !!reviewConfigOf(useRuntimeConfig(event).review);
});
