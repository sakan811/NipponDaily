/**
 * The parts of the omamori drawn outside the stylesheet: the cord it hangs
 * from (`CharmCord.vue`) and the share image (`og-card.ts`), which is drawn on
 * the server and cannot read a CSS token. The colours mirror `--charm-face`,
 * `--charm-gold` and `--charm-ink-soft` in tailwind.css; test/unit/seasons-css-sync.test.ts fails if
 * the two drift apart. Data-free.
 */

/** The plain silk face, in light mode. */
export const CHARM_SILK = "#fffdf9";
/** Gold thread: the cord of a season that does not dye it. */
export const CHARM_GOLD = "#d9b24c";

/** The quieter ink on the silk: the card's headline and its credit. */
export const CHARM_INK_SOFT = "#6b5d52";

/** The hanging loop, agemaki knot and tails, in a box of `width` by `height`. */
export const CHARM_CORD = {
  width: 24,
  height: 30,
  loop: { d: "M12 17C4.5 13 4.5 2 12 2s7.5 11 0 15", width: 2.2 },
  knot: "M12 14.5l-4.5 5 4.5 4.5 4.5-4.5z",
  tails: { d: "M10.5 23l-1.5 6.5M13.5 23l1.5 6.5", width: 1.6 },
} as const;
