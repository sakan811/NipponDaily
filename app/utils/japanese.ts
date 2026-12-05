/** Splits a string into Japanese and other runs, so the Japanese can carry lang="ja". */
export const japaneseRuns = (text: string) =>
  text
    .split(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+)/u)
    .filter(Boolean)
    .map((run) => ({
      text: run,
      ja: /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(run),
    }));
