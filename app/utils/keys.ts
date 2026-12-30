/** What the pages' own keys have in common, written once. */

const pressedIn = (event: Event, selector: string): boolean =>
  !!(event.target as HTMLElement | null)?.closest?.(selector);

/** A single press with no modifier that nothing else has taken. */
export const isPlainPress = (event: KeyboardEvent): boolean =>
  !event.defaultPrevented &&
  !event.repeat &&
  !event.altKey &&
  !event.ctrlKey &&
  !event.metaKey;

/** Whether the press belongs to a box the reader is typing in; a read-only one
 *  takes no text, so it does not count. */
export const isTyping = (event: Event): boolean =>
  pressedIn(event, "input:not([readonly]), textarea:not([readonly]), select");

/** Whether no control holds the focus: it rests on the page, or on its `<main>`,
 *  which takes it from a click on plain content and from the skip link. */
export const nothingFocused = (): boolean => {
  const focused = document.activeElement;
  return !focused || focused === document.body || focused.id === "main";
};

/** Which of a list a number key names (1 is the first), or -1. */
export const numberPressed = (event: KeyboardEvent): number =>
  isPlainPress(event) && !isTyping(event) && /^[1-9]$/.test(event.key)
    ? Number(event.key) - 1
    : -1;

/** Whether focus rests on a card's question. Once it is answered, Enter and
 *  Space there move on. */
export const onQuestion = (event: Event): boolean =>
  pressedIn(
    event,
    "[data-testid=quiz-choices], [data-testid=quiz-tiles], #quiz-typed",
  );
