/**
 * The kanji index: KANJIDIC2's record of each character the open words are
 * written with, and which open words use it. The records are the committed
 * data/reference/kanji.json (`pnpm data:kanji`), the same KANJIDIC2 data the
 * entries' readings and layers are checked against, with each character's
 * strokes from data/reference/strokes.json (`pnpm data:strokes`, KanjiVG) and
 * the shapes it contains from data/reference/components.json
 * (`pnpm data:components`, KRADFILE), so
 * nothing here is a new claim: it reads the characters of each term across
 * words.
 *
 * Server and tests only, for the same reason as shared/words.ts: every
 * function takes `today` and looks only at open days, so a kanji used only by
 * an upcoming word is not listed and has no page.
 */
import type {
  KanjiComponent,
  KanjiDetail,
  KanjiLookAlike,
  KanjiSummary,
  ReviewKanji,
  ReviewWord,
  KanjiWordRef,
  Morpheme,
} from "~~/types/index";
import kanjiReference from "~~/data/reference/kanji.json";
import strokeReference from "~~/data/reference/strokes.json";
import componentReference from "~~/data/reference/components.json";
import { distinctKanji as kanjiOf, katakanaToHiragana } from "./japanese";
import { KANJI_ALSO_LIMIT, KANJI_LOOK_ALIKE_LIMIT } from "./limits";
import { partDetail } from "./parts";
import { kanjiGradeGroup } from "./word-labels";
import { memoByDay, memoByDayAndKey } from "./day-memo";
import { openWords, refOf, todayJst } from "./words";

interface KanjiRecord {
  strokeCount: number;
  grade?: number;
  freq?: number;
  on: string[];
  kun: string[];
  meanings: string[];
}

const RECORDS = kanjiReference.kanji as Record<string, KanjiRecord>;
const STROKES = strokeReference.strokes as Record<string, string[]>;
const COMPONENTS = componentReference.components as Record<string, string[]>;

/** How many kanji of the snapshot KRADFILE lists each shape in. */
const SHAPE_COUNTS = new Map<string, number>();
for (const parts of Object.values(COMPONENTS))
  for (const s of new Set(parts))
    SHAPE_COUNTS.set(s, (SHAPE_COUNTS.get(s) ?? 0) + 1);

const KANJI_WITH_SHAPES = Object.keys(COMPONENTS).length;

/** The shapes the shape cards may ask for. They are picked because they look
 *  the same alone and inside a kanji: KRADFILE writes many others with a
 *  character that stands in for them (化 for the left side of 休), and lists a
 *  small one (口, 日) only in some of the kanji it can be seen in. */
export const ASKED_SHAPES: readonly string[] = [
  ..."言心雨門車食皿耳虫火方舟石貝糸金馬魚鳥鬼隹頁酉禾",
];

/** The rarest of those shapes a kanji contains, other than itself. */
const shapeAsked = (char: string): string | undefined =>
  ASKED_SHAPES.filter((s) => s !== char && COMPONENTS[char]?.includes(s)).sort(
    (a, b) => SHAPE_COUNTS.get(a)! - SHAPE_COUNTS.get(b)!,
  )[0];

/** Whether KRADFILE lists a shape in a kanji, or in a shape of that kanji: it
 *  gives 嵐 the shape 風, and 虫 only to 風. */
const holdsShape = (char: string, shape: string): boolean =>
  char === shape ||
  !!COMPONENTS[char]?.some(
    (s) => s === shape || COMPONENTS[s]?.includes(shape),
  );

/** How alike two kanji are, from 0 to 1: the part of their shapes they share,
 *  a shape few kanji have weighing more than a common one. */
function likeness(a: string, b: string): number {
  const mine = new Set(COMPONENTS[a]);
  const theirs = new Set(COMPONENTS[b]);
  let shared = 0;
  let all = 0;
  for (const s of new Set([...mine, ...theirs])) {
    const weight = Math.log(KANJI_WITH_SHAPES / SHAPE_COUNTS.get(s)!);
    all += weight;
    if (mine.has(s) && theirs.has(s)) shared += weight;
  }
  return all ? shared / all : 0;
}

/** The other kanji of open words, those that share the most of a kanji's shapes
 *  first, then the most used. */
const byLikeness = (char: string, index: KanjiSummary[]) =>
  index
    .filter((k) => k.char !== char)
    .map((k) => ({ char: k.char, like: likeness(char, k.char) }))
    .sort((a, b) => b.like - a.like);

const fewAlike = (list: ReturnType<typeof byLikeness>): KanjiLookAlike[] =>
  list.slice(0, KANJI_LOOK_ALIKE_LIMIT).map((k) => ({
    char: k.char,
    meanings: [...(RECORDS[k.char]?.meanings ?? [])],
  }));

/** The other kanji of open words that share shapes with one, the most alike
 *  first. Memoized by kanji and day. */
export const kanjiLookAlikes = memoByDayAndKey(
  (char: string, today: string): KanjiLookAlike[] =>
    fewAlike(byLikeness(char, kanjiIndex(today)).filter((k) => k.like > 0)),
  todayJst,
);

/**
 * A word among `words` to leave a kanji out of, with the look-alikes that do
 * not fit there. One that makes an open word read the same, or that has the
 * same kun'yomi (as kanji that can stand for one another do), is left out, since
 * it could be right too. Undefined when no word or no look-alike is left.
 */
export function kanjiGap(
  char: string,
  words: readonly ReviewWord[],
  today: string,
): ReviewKanji["gap"] {
  const kunOf = (c: string) =>
    (RECORDS[c]?.kun ?? []).map((kun) => kun.replace(/-/g, ""));
  const mine = new Set(kunOf(char));
  const unlike = kanjiLookAlikes(char, today)!.filter(
    (k) => !kunOf(k.char).some((kun) => mine.has(kun)),
  );
  for (const word of words) {
    if (word.term === char || word.term.split(char).length !== 2) continue;
    const without = unlike.filter((k) => {
      const written = word.term.replace(char, k.char);
      return !openWords(today).some(
        (e) => e.term === written && e.kana === word.kana,
      );
    });
    if (without.length) return { word, without };
  }
  return undefined;
}

/** Every kanji an open word is written with: most-used first, then by grade
 *  (earlier grades first, the ungraded last), then by character. Memoized by
 *  day. */
export const kanjiIndex = memoByDay(computeKanjiIndex, todayJst);

function computeKanjiIndex(today: string): KanjiSummary[] {
  const counts = new Map<string, number>();
  for (const e of openWords(today)) {
    for (const c of kanjiOf(e.term)) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const gradeOf = (c: string) => kanjiGradeGroup(RECORDS[c]?.grade);
  return [...counts.entries()]
    .map(([char, count]) => ({
      char,
      count,
      ...(RECORDS[char]?.grade ? { grade: RECORDS[char].grade } : {}),
      ...(shapeAsked(char) ? { shape: shapeAsked(char) } : {}),
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        gradeOf(a.char) - gradeOf(b.char) ||
        a.char.localeCompare(b.char, "ja"),
    );
}

/** The shapes a kanji contains, each with the other kanji of open words that
 *  contain it too (a kanji that is the shape itself is not one of them). */
function componentsOf(char: string, index: KanjiSummary[]): KanjiComponent[] {
  const parts = COMPONENTS[char];
  if (!parts) return [];
  const open = new Set(index.map((k) => k.char));
  return parts.map((text) => {
    // `index` is most-used first, so the first few are the ones worth naming.
    const others = index
      .map((k) => k.char)
      .filter((c) => c !== char && c !== text && COMPONENTS[c]?.includes(text));
    return {
      text,
      isKanji: open.has(text),
      also: others.slice(0, KANJI_ALSO_LIMIT),
      alsoCount: others.length,
    };
  });
}

/**
 * Whether a word reads `char` with an on'yomi or a kun'yomi, read off its own
 * parts: a part that is the kanji (with any okurigana written after it) and
 * not marked irregular, whose reading before rendaku or sokuon equals one of
 * KANJIDIC2's readings. Only an answer of one kind counts; anything else
 * (no such part, no match, or both kinds) is undefined, never a guess.
 */
export function readingKindOf(
  char: string,
  record: Pick<KanjiRecord, "on" | "kun">,
  morphemes: readonly Morpheme[],
): "on" | "kun" | undefined {
  const kinds = new Set<"on" | "kun">();
  for (const m of morphemes) {
    if (m.irregular || !m.text.startsWith(char)) continue;
    const rest = m.text.slice(char.length);
    if (kanjiOf(rest).length) continue;
    const reading = katakanaToHiragana(m.base ?? m.reading);
    const okurigana = katakanaToHiragana(rest);
    if (
      !okurigana &&
      record.on.some(
        (on) => katakanaToHiragana(on.replace(/-/g, "")) === reading,
      )
    )
      kinds.add("on");
    if (
      record.kun.some((kun) => {
        const [stem = "", tail = ""] = kun.replace(/-/g, "").split(".");
        return okurigana
          ? tail.startsWith(okurigana) && reading === stem + okurigana
          : reading === stem;
      })
    )
      kinds.add("kun");
  }
  return kinds.size === 1 ? [...kinds][0] : undefined;
}

/** What a review card shows of a kanji an open word is written with. */
export function kanjiCard(
  char: string,
  today?: string,
): ReviewKanji | undefined {
  const record = RECORDS[char];
  const summary = kanjiIndex(today).find((k) => k.char === char);
  if (!record || !summary) return undefined;
  const { strokeCount, on, kun, meanings } = record;
  return { ...summary, strokeCount, on, kun, meanings };
}

/** One kanji with the open words written with it, or undefined when no open
 *  word uses it. Memoized by kanji and day. */
export const kanjiDetail = memoByDayAndKey(computeKanjiDetail, todayJst);

function computeKanjiDetail(
  char: string,
  today: string,
): KanjiDetail | undefined {
  const record = RECORDS[char];
  if (!record) return undefined;
  const shape = shapeAsked(char);
  const words = openWords(today)
    .filter((e) => kanjiOf(e.term).includes(char))
    .map((e): KanjiWordRef => {
      const readingKind = readingKindOf(char, record, e.morphemes);
      return {
        ...refOf(e),
        level: e.level,
        ...(readingKind && { readingKind }),
      };
    });
  if (!words.length) return undefined;
  const others = byLikeness(char, kanjiIndex(today));
  const alikes = others.filter((k) => k.like > 0);
  return {
    char,
    strokeCount: record.strokeCount,
    ...(record.grade ? { grade: record.grade } : {}),
    ...(record.freq ? { freq: record.freq } : {}),
    // Copies: the answer is frozen, and the records are shared data.
    on: [...record.on],
    kun: [...record.kun],
    meanings: [...record.meanings],
    count: words.length,
    words,
    isPart: partDetail(char, today) !== undefined,
    ...(STROKES[char] ? { strokes: [...STROKES[char]] } : {}),
    ...(COMPONENTS[char]
      ? { components: componentsOf(char, kanjiIndex(today)) }
      : {}),
    ...(alikes.length ? { lookAlikes: fewAlike(alikes) } : {}),
    ...(shape
      ? {
          shape: {
            text: shape,
            without: fewAlike(others.filter((k) => !holdsShape(k.char, shape))),
          },
        }
      : {}),
  };
}
