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
  KanjiSummary,
  ReviewKanji,
  KanjiWordRef,
  Morpheme,
} from "~~/types/index";
import kanjiReference from "~~/data/reference/kanji.json";
import strokeReference from "~~/data/reference/strokes.json";
import componentReference from "~~/data/reference/components.json";
import { distinctKanji as kanjiOf, katakanaToHiragana } from "./japanese";
import { KANJI_ALSO_LIMIT } from "./limits";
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
  };
}
