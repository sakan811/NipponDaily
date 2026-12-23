import { REVIEW_DB_BEHIND, REVIEW_KEY_REFUSED } from "~~/shared/error-copy";

/** Why something of the owner's is not on screen: closed to this visitor (or not set up),
 *  signed out or offline, or the database behind them failed, refused the
 *  server's key, or lacks what this version asks for. */
export type ReviewTrouble =
  "closed" | "unreachable" | "failed" | "refused" | "behind";

export function troubleOf(error: unknown): ReviewTrouble {
  const failure = error as {
    statusCode?: number;
    data?: { data?: { reason?: string } };
  } | null;
  const status = failure?.statusCode;
  if (status === 403 || status === 404) return "closed";
  const reason = failure?.data?.data?.reason;
  if (reason === REVIEW_KEY_REFUSED) return "refused";
  if (reason === REVIEW_DB_BEHIND) return "behind";
  // No status: offline, or the sign-in ran out and the request was sent to the
  // sign-in page, which a script may not follow.
  return status ? "failed" : "unreachable";
}

/** What the owner is told. Someone turned away is shown the page for everyone. */
export const TROUBLE_TEXT = {
  unreachable:
    "The reviews could not be reached. You may be offline, or need to sign in again.",
  failed:
    "The review database did not answer. It may be paused; try again shortly.",
  refused:
    "The review database refused this site's key. Check the secret key in the hosting settings, then deploy again.",
  behind:
    "The review database is behind this version of the app. Run the newest files in supabase/migrations/ on it.",
} as const;
