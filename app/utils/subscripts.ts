import type { WordEntry } from "~~/types/index";

/** A run of a source's text that holds subscript digits (pi₁dari, yo₂si). */
const SUBSCRIPTED =
  /[\p{L}\p{M}\u2080-\u2089]*[\u2080-\u2089][\p{L}\p{M}\u2080-\u2089]*/gu;

const plain = (text: string): string =>
  text.replace(/[\u2080-\u2089]/g, (d) => String(d.charCodeAt(0) - 0x2080));

/**
 * A headline with the subscripts its own sources write: an Old Japanese form
 * typed plainly (pi1dari) is shown as the quoted line spells it (pi₁dari).
 * Only a form the entry's quotes hold is changed, so nothing is guessed.
 */
export function withSubscripts(
  headline: string,
  entry: Pick<WordEntry, "sources" | "otherReadings">,
): string {
  const quotes = [
    ...entry.sources.map((s) => s.quote),
    ...(entry.otherReadings ?? []).flatMap((r) => r.quotes),
  ];
  const forms = new Set(quotes.flatMap((q) => q.match(SUBSCRIPTED) ?? []));
  let out = headline;
  for (const form of forms)
    if (/\p{L}/u.test(form)) out = out.replaceAll(plain(form), form);
  return out;
}
