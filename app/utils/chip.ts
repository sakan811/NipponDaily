/** The tag shape, border, fill and focus ring shared by the search box and the sort menu. */
export const FIELD_CLASS =
  "season-chip border border-stone-500 bg-white dark:bg-stone-900/50 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30";

/** The classes of a filter chip: pressed, idle, or idle with nothing to pick. */
export const chipClass = (pressed: boolean, empty: boolean): string =>
  [
    "season-chip inline-flex items-center gap-1.5 border px-3 py-1 text-sm tap-target transition-colors",
    pressed
      ? "border-primary-500 bg-primary-500/10 text-primary-700 dark:text-primary-300"
      : "border-stone-500 bg-white dark:bg-stone-900/50 hover:border-primary-500",
    empty && !pressed ? "opacity-40 cursor-not-allowed" : "cursor-pointer",
  ].join(" ");

/** The shape of a toggle or link chip (the practice toggle, Explore's starts, the kanji grouping). */
export const CHIP = "season-chip tap-row border px-3 py-1";
/** A chip that is on or is the current page. */
export const CHIP_ON =
  "border-primary-500 bg-primary-500/10 text-primary-700 dark:text-primary-300";
/** An answer offered on a card, before one is picked; picked right it is CHIP_ON. */
export const CHOICE =
  "season-chip tap-target flex w-full items-center justify-center gap-1.5 border px-3 py-1.5 text-center leading-snug break-words [overflow-wrap:anywhere] transition-colors";
/** A chip that is off. */
export const CHIP_OFF =
  "border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-primary-500 hover:text-primary-700 dark:hover:text-primary-300";
