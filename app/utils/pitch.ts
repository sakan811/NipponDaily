/**
 * Pitch accent, from the mora number after which the pitch falls.
 *
 * An entry's `pitch` holds those numbers exactly as the accent dictionary
 * gives them (0: the pitch never falls, 1: it falls after the first mora…).
 * Everything here only lays that number over the word's own kana, so a reader
 * can see it; it adds no new fact. Used by the page, the pitch builder and the
 * tests.
 */

/** Kana that join the mora before them (きゃ, ファ) rather than make their own. */
const COMBINING = /[ゃゅょゎぁぃぅぇぉャュョヮァィゥェォ]/;

/** A reading cut into morae (the beats pitch is counted in): ちょっと is
 *  ちょ, っ, と; ニッポン is ニ, ッ, ポ, ン; ラーメン is ラ, ー, メ, ン. */
export function moraeOf(kana: string): string[] {
  const morae: string[] = [];
  for (const ch of kana) {
    if (COMBINING.test(ch) && morae.length) morae[morae.length - 1] += ch;
    else morae.push(ch);
  }
  return morae;
}

/** The morae a pitch number counts: a ～ that marks where a prefix or suffix
 *  attaches is not a mora, so it is left out. */
export const pitchMoraeOf = (kana: string): string[] =>
  moraeOf(kana.replace(/[～〜]/g, ""));

/** High (`true`) or low (`false`) for each of `count` morae. */
export function pitchContour(count: number, accent: number): boolean[] {
  return Array.from({ length: count }, (_, i) => {
    const mora = i + 1;
    if (accent === 0) return mora > 1; // flat: low, then high
    if (accent === 1) return mora === 1; // falls after the first
    return mora > 1 && mora <= accent;
  });
}

export type PitchType = "heiban" | "atamadaka" | "nakadaka" | "odaka";

/** The name of an accent pattern in a word of `count` morae. */
export function pitchType(count: number, accent: number): PitchType {
  if (accent === 0) return "heiban";
  if (accent === 1) return "atamadaka";
  return accent === count ? "odaka" : "nakadaka";
}

/** The pattern of each accent a word is given, in the order given. A ～ that
 *  marks where a prefix or suffix attaches is not a mora, so it is not counted. */
export function pitchTypesOf(
  kana: string,
  pitch: readonly number[] = [],
): PitchType[] {
  const count = pitchMoraeOf(kana).length;
  return pitch.map((accent) => pitchType(count, accent));
}

/** A word whose entry shows no accent, as a filter names it. */
export const PITCH_UNSTATED = {
  label: "No accent shown",
  hint: "The accent list does not give this spelling and reading, or the two sources behind it share no accent for it.",
};

/** What each pattern means, for people who do not know the names. */
export const PITCH_TYPES: Record<PitchType, { label: string; hint: string }> = {
  heiban: {
    label: "flat (heiban)",
    hint: "Low on the first mora, then high, and it does not fall afterwards, not even on a following particle.",
  },
  atamadaka: {
    label: "head-high (atamadaka)",
    hint: "High on the first mora, then it falls.",
  },
  nakadaka: {
    label: "middle-high (nakadaka)",
    hint: "Low on the first mora, high through the accented mora, then it falls.",
  },
  odaka: {
    label: "tail-high (odaka)",
    hint: "Low on the first mora, high to the end, and it falls on a following particle.",
  },
};

/** The name of the pattern an accent gives a reading, as a reader sees it
 *  ("flat (heiban)"). */
export const pitchLabelOf = (kana: string, accent: number): string =>
  PITCH_TYPES[pitchType(pitchMoraeOf(kana).length, accent)].label;

/** What a mora is, in the terms `moraeOf` counts by. */
export const MORA_NOTE =
  "A mora is one beat of the word, the unit pitch is counted in. Most kana are one beat each; a small ゃ, ゅ, ょ or ぁ joins the kana before it (きゃ is one beat), while ん, っ and the long-vowel mark ー each count as a beat of their own.";

/** Where the pitch falls, named by the mora itself: "falls after と (beat 2)". */
export function fallText(morae: readonly string[], accent: number): string {
  return `falls after ${morae[accent - 1] ?? ""} (beat ${accent})`;
}

/** The diagram as words, for a screen reader: each mora high or low, then
 *  where it falls. Read off the same contour the diagram draws. */
export function spokenPitch(
  morae: readonly string[],
  contour: readonly boolean[],
  accent: number,
): string {
  const beats = morae
    .map((m, i) => `${m} ${contour[i] ? "high" : "low"}`)
    .join(", ");
  return accent === 0
    ? `${beats}; it does not fall`
    : `${beats}; ${fallText(morae, accent)}`;
}

/** A reading with ↓ after the mora where the pitch falls (は↓し; no ↓ when it
 *  never falls), the way the entry page marks it, in plain text. */
export function markFall(kana: string, accent: number): string {
  return moraeOf(kana)
    .map((mora, i) => (i + 1 === accent ? `${mora}↓` : mora))
    .join("");
}
