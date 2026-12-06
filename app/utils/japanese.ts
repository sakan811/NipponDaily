/** Han, Hiragana and Katakana by Unicode script: wider than `KANJI_CHARS` in
 *  shared/japanese.ts on purpose (CJK extensions and 々 also read as Japanese
 *  text in a run, so they carry lang="ja"). */
const JAPANESE_CLASS =
  "[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}]";
const RUN = new RegExp(`(${JAPANESE_CLASS}+)`, "u");
const STARTS_JAPANESE = new RegExp(`^${JAPANESE_CLASS}`, "u");

/** Splits a string into Japanese and other runs, so the Japanese can carry lang="ja". */
export const japaneseRuns = (text: string) =>
  text
    .split(RUN)
    .filter(Boolean)
    .map((run) => ({ text: run, ja: STARTS_JAPANESE.test(run) }));
