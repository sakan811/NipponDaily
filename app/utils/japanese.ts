/** Han, Hiragana and Katakana by Unicode script extension: wider than
 *  `KANJI_CHARS` in shared/japanese.ts on purpose (CJK extensions, 々, the
 *  long-vowel mark ー, the dakuten marks and 、。 also read as Japanese text in
 *  a run, so they carry lang="ja"). */
const JAPANESE_CLASS = "[\\p{scx=Han}\\p{scx=Hiragana}\\p{scx=Katakana}]";
const RUN = new RegExp(`(${JAPANESE_CLASS}+)`, "u");
const STARTS_JAPANESE = new RegExp(`^${JAPANESE_CLASS}`, "u");

/** Splits a string into Japanese and other runs, so the Japanese can carry lang="ja". */
export const japaneseRuns = (text: string) =>
  text
    .split(RUN)
    .filter(Boolean)
    .map((run) => ({ text: run, ja: STARTS_JAPANESE.test(run) }));
