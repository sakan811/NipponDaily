/**
 * The words of the error pages, written once: `pages/[...slug].vue` (a missing
 * route) and `error.vue` (any other error that reaches the page) both read
 * them, so a 404 says the same thing wherever it is shown. Data-free and
 * import-free, so the app may import it.
 */

export const NOT_FOUND_COPY = {
  title: "Page not found",
  heading: "Nothing at this address",
  detail:
    "The page may have moved, or the address may have a typo. Today's word and Explore are good places to look.",
} as const;

export const ERROR_COPY = {
  title: "Something went wrong",
  heading: "Something went wrong",
  detail:
    "The page could not be shown. This is usually temporary, so trying again often works.",
} as const;

/** The reason a failed review answer carries when the database refused the server's
 *  key: a setting to correct, where any other failure may pass by itself. */
export const REVIEW_KEY_REFUSED = "key-refused";
/** The one it carries when the database lacks a function this version asks for:
 *  a migration still to run. */
export const REVIEW_DB_BEHIND = "database-behind";
