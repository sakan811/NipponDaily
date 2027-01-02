import { kanaLookAlikes, type KanaCard } from "../data/kana-guide";
import type { KanaSide, KanjiSide, WordSide } from "./learn";
import { moraeOf } from "./pitch";
import {
  foldForSearch,
  longVowels,
  searchFor,
  soundOf,
  kanaOf,
} from "~~/shared/search-text";
import { distinctKanji, katakanaToHiragana } from "~~/shared/japanese";
import { JLPT_LEVELS, jlptAsks } from "~~/shared/jlpt";
import { kanjiGradeGroup } from "~~/shared/word-labels";
import type { KanjiDetail, ReviewKanji, ReviewWord } from "~~/types/index";

/**
 * The questions of the flashcards' “Choose” and “Type” styles, built from what
 * the entries already say: the wrong choices are other words' own answers, and
 * a typed answer is compared with the entry's reading. No fact is added.
 */

/** One answer offered. */
export interface Choice {
  text: string;
  right: boolean;
  /** On a wrong one, what it is the answer to, to tell the two apart. */
  of?: string;
}
type Wrong = Required<Omit<Choice, "right">>;

/** Wrong answers offered beside the right one. */
const WRONG_CHOICES = 3;

/** A wrong choice a reader picked, and the right one it was taken for. */
export interface MixUp {
  right: string;
  wrong: Choice;
}

/** The mix-up a card's choices can offer again, the newest first: one for the
 *  same right answer, whichever way the card asked for it. */
export const mixUpFor = (
  choices: readonly Choice[],
  mixUps: readonly MixUp[] = [],
): MixUp | undefined => {
  const right = choices.find((c) => c.right)?.text;
  return mixUps.find((m) => m.right === right && m.wrong.text !== right);
};

/** The choices with the one the card was mixed up with among them, in place of
 *  another wrong one, unless it is there already. */
export function withMixUp(
  choices: readonly Choice[],
  mixUp?: MixUp,
): readonly Choice[] {
  if (!mixUp || choices.some((c) => c.text === mixUp.wrong.text))
    return choices;
  const at = choices.findIndex((c) => !c.right);
  return choices.map((c, i) => (i === at ? mixUp.wrong : c));
}

/** A stable number for a text (FNV-1a), so the server and the browser deal the
 *  same choices in the same places. */
const hash = (text: string): number => {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193);
  return h >>> 0;
};
const byHash = <T>(items: readonly T[], key: (item: T) => string): T[] =>
  items
    .map((item) => [hash(key(item)), item] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, item]) => item);

/** The right answer among `wrong` ones, at a place `seed` decides. */
const deal = (right: string, wrong: readonly Wrong[], seed: string): Choice[] =>
  byHash(
    [
      { text: right, right: true },
      ...wrong.map((w) => ({ ...w, right: false })),
    ],
    ({ text }) => `${seed}:place:${text}`,
  );

/** The first wrong choices, each text once and never the right one. */
const pickWrong = (wrong: readonly Wrong[], right: string): Wrong[] => {
  const byText = new Map<string, Wrong>();
  for (const w of wrong)
    if (w.text !== right && !byText.has(w.text)) byText.set(w.text, w);
  return [...byText.values()].slice(0, WRONG_CHOICES);
};

/** A meaning's senses, bare: without notes in brackets, “to” or an article. */
const senses = (meaning: string): string[] =>
  meaning
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .split(/[,;/]/)
    .map((s) => s.trim().replace(/^(?:to|an?|the) /, ""))
    .filter(Boolean);

/** A term without the ～ that marks a prefix or suffix. */
const unmarked = (term: string): string => term.replace(/[~～〜]/g, "");

/** Whether `other` could also be a right answer: written or read alike, or
 *  sharing a sense. */
const alike = (word: ReviewWord, other: ReviewWord): boolean => {
  const mine = new Set(senses(word.meaning));
  return (
    unmarked(word.term) === unmarked(other.term) ||
    [word.kana, ...(word.alsoRead ?? [])].includes(other.kana) ||
    senses(other.meaning).some((s) => mine.has(s))
  );
};

/** Whether a card asks for a word's meaning. */
const asksMeaning = (mode: WordSide) => mode === "term" || mode === "alike";

/** What a card asks for: the meaning, the reading, or the word itself. */
const answerOf = (word: ReviewWord, mode: WordSide): string =>
  asksMeaning(mode) ? word.meaning : mode === "kana" ? word.kana : word.term;

/** What a word has to be asked by, beside its own three sides. */
export interface WordHas {
  sentence: boolean;
  /** A word written like it, to tell it from. */
  alike: boolean;
}

/** The ways a word can be asked: a word in kana alone has no reading to ask
 *  for, and one of a single beat no reading to put together. */
export const wordSides = (word: ReviewWord, has: WordHas): WordSide[] => [
  "term",
  "meaning",
  ...(word.term === word.kana
    ? []
    : (["kana", "reading"] as const satisfies WordSide[])),
  ...(word.term !== word.kana && beatsOf(word.kana).length > 1
    ? (["tiles"] as const)
    : []),
  ...(has.alike ? (["alike"] as const) : []),
  ...(has.sentence ? (["gap"] as const) : []),
];

/** The way `day` brings a card, of those it has. */
const sideOn = <S>(sides: readonly S[], card: string, day: string): S =>
  sides[hash(`${card}:${day}`) % sides.length]!;

/** The question of the JLPT each way stands for, where it is one of them. */
const EXAM_ITEM = {
  kana: "reading",
  tiles: "reading",
  reading: "orthography",
  gap: "context",
} as const;

/** How “Mixed” asks a word on `day`: for its meaning, by its meaning, among
 *  words written like it, or as the JLPT asks a word of its level (how it is
 *  read, how it is written, which word fits a sentence). Another day brings
 *  another way. */
export function mixedSide(
  word: ReviewWord,
  day: string,
  has: WordHas,
): WordSide {
  const sides = wordSides(word, has).filter((side) => {
    const item = side in EXAM_ITEM && EXAM_ITEM[side as keyof typeof EXAM_ITEM];
    return !item || jlptAsks(item, word.level);
  });
  return sideOn(sides, word.date, day);
}

/** The kana a word is written to end in, or nothing: 食べる and 見る end alike. */
const ending = ({ term }: ReviewWord): string =>
  /[ぁ-ん]$/.exec(term)?.[0] ?? "";

const isVerb = (word: ReviewWord) => word.meaning.startsWith("to ");

const levelsApart = (a: ReviewWord, b: ReviewWord) =>
  Math.abs(JLPT_LEVELS.indexOf(a.level) - JLPT_LEVELS.indexOf(b.level));

/** The words of `pool` written with a kanji of `word`, those that end alike and
 *  then the nearest in level first: what it is most easily mixed up with, as
 *  many as a card offers. */
export function lookAlikes<T extends ReviewWord>(
  word: ReviewWord,
  pool: readonly T[],
): T[] {
  const mine = distinctKanji(word.term);
  if (!mine.length) return [];
  return byHash(
    pool.filter(
      (o) => mine.some((char) => o.term.includes(char)) && !alike(word, o),
    ),
    (o) => `${word.date}:${o.date}`,
  )
    .sort(
      (a, b) =>
        Number(ending(b) === ending(word)) -
          Number(ending(a) === ending(word)) ||
        levelsApart(a, word) - levelsApart(b, word),
    )
    .slice(0, WRONG_CHOICES);
}

/** The choices for a word, or none when `pool` has no wrong answer to offer.
 *  Words of its level, and verbs for a verb, come first, so the shape of an
 *  answer does not give it away. When the choices are words or readings, those
 *  that end alike come first (べる in a reading would tell 食べる), then those
 *  that share a kanji with it, so it is read whole and not known by one. */
export function wordChoices(
  word: ReviewWord,
  mode: WordSide,
  pool: readonly ReviewWord[],
  seed = "",
): Choice[] {
  const key = `${word.date}:${mode}:${seed}`;
  const right = answerOf(word, mode);
  const near = new Set(mode === "term" ? [] : lookAlikes(word, pool));
  const closeness = (o: ReviewWord) =>
    (asksMeaning(mode) ? 0 : 6 * Number(ending(o) === ending(word))) +
    3 * Number(near.has(o)) +
    Number(o.level === word.level) +
    Number(isVerb(o) === isVerb(word));
  const wrong = byHash(
    pool.filter((o) => !alike(word, o)),
    (o) => `${key}:${o.date}`,
  )
    .sort((a, b) => closeness(b) - closeness(a))
    .map((o) => ({
      text: answerOf(o, mode),
      of: asksMeaning(mode) || mode === "kana" ? o.term : o.meaning,
    }));
  const picked = pickWrong(wrong, right);
  return picked.length ? deal(right, picked, key) : [];
}

/** The meanings of a kanji offered as one answer: its first few, as KANJIDIC2
 *  orders them, so a choice stays short. */
const SHOWN_MEANINGS = 3;
const meaningsOf = (kanji: Pick<ReviewKanji, "meanings">) =>
  kanji.meanings.slice(0, SHOWN_MEANINGS).join(", ");

/** The choices for a kanji's meaning, or none when it has no meaning or `pool`
 *  no wrong one. A kanji that shares a meaning is never offered as wrong; those
 *  of a near school grade come first. */
export function kanjiChoices(
  kanji: ReviewKanji,
  pool: readonly ReviewKanji[],
  seed = "",
): Choice[] {
  const key = `${kanji.char}:${seed}`;
  const mine = new Set(senses(kanji.meanings.join(",")));
  if (!mine.size) return [];
  const grade = kanjiGradeGroup(kanji.grade);
  const away = (o: ReviewKanji) => Math.abs(kanjiGradeGroup(o.grade) - grade);
  const wrong = byHash(
    pool.filter((o) => {
      const theirs = senses(o.meanings.join(","));
      return theirs.length > 0 && !theirs.some((s) => mine.has(s));
    }),
    (o) => `${key}:${o.char}`,
  )
    .sort((a, b) => away(a) - away(b))
    .map((o) => ({ text: meaningsOf(o), of: o.char }));
  const right = meaningsOf(kanji);
  const picked = pickWrong(wrong, right);
  return picked.length ? deal(right, picked, key) : [];
}

/** The kanji to choose between when a kanji is asked for by its meaning
 *  (`alike`), by a shape in it (`shape`) or by a word it is left out of
 *  (`gap`): those it looks most like, or none when there is no wrong one to
 *  offer. One that shares a meaning is never offered as wrong, except by shape,
 *  where none contains the shape. */
export function lookAlikeChoices(
  kanji: Pick<KanjiDetail, "char" | "meanings" | "lookAlikes"> &
    Pick<ReviewKanji, "gap"> & {
      /** A review card has the shape alone, so it cannot be asked by it. */
      shape?: KanjiDetail["shape"] | string;
    },
  mode: "alike" | "shape" | "gap",
): Choice[] {
  const mine = new Set(senses(kanji.meanings.join(",")));
  if (mode === "alike" && !mine.size) return [];
  const others =
    mode === "shape"
      ? typeof kanji.shape === "object"
        ? kanji.shape.without
        : []
      : ((mode === "gap" ? kanji.gap?.without : kanji.lookAlikes) ?? []).filter(
          (o) => !senses(o.meanings.join(",")).some((s) => mine.has(s)),
        );
  const wrong = others
    .filter((o) => o.meanings.length)
    .map((o) => ({ text: o.char, of: meaningsOf(o) }));
  const picked = pickWrong(wrong, kanji.char);
  return picked.length ? deal(kanji.char, picked, `${kanji.char}:${mode}`) : [];
}

/** A kanji's reading as a card offers it: the okurigana's dot stays, as on the
 *  kanji's page, and the mark of a prefix or suffix goes. */
const bareReading = (reading: string) => reading.replace(/-/g, "");

/** The choices for a kanji's reading: one of the first its kind lists, among
 *  readings of the same kind that are none of its own, the nearest in length
 *  first. None when it has no reading or `pool` no wrong one. */
export function kanjiReadingChoices(
  kanji: ReviewKanji,
  pool: readonly ReviewKanji[],
  seed = "",
): Choice[] {
  const key = `${kanji.char}:reading:${seed}`;
  const kinds = (["on", "kun"] as const).filter((k) => kanji[k].length);
  const kind = kinds[hash(key) % kinds.length];
  if (!kind) return [];
  const mine = [...new Set(kanji[kind].map(bareReading))].slice(0, 2);
  const right = mine[hash(`${key}:which`) % mine.length]!;
  /** A reading with its okurigana and without, in one script. */
  const forms = (reading: string) => {
    const kana = katakanaToHiragana(bareReading(reading));
    return [kana.replace(".", ""), kana.split(".")[0]!];
  };
  const own = new Set([...kanji.on, ...kanji.kun].flatMap(forms));
  const wrong = byHash(
    pool
      .filter((o) => o.char !== kanji.char)
      .flatMap((o) =>
        o[kind]
          .slice(0, 2)
          .map((r) => ({ text: bareReading(r), of: `a reading of ${o.char}` })),
      )
      .filter(({ text }) => !forms(text).some((form) => own.has(form))),
    ({ text, of }) => `${key}:${of}:${text}`,
  ).sort(
    (a, b) =>
      Number(b.text.includes(".") === right.includes(".")) -
        Number(a.text.includes(".") === right.includes(".")) ||
      Math.abs(a.text.length - right.length) -
        Math.abs(b.text.length - right.length),
  );
  const picked = pickWrong(wrong, right);
  return picked.length ? deal(right, picked, key) : [];
}

/** The ways a kanji can be asked. */
export const kanjiSides = (kanji: ReviewKanji): KanjiSide[] => [
  "kanji",
  ...(lookAlikeChoices(kanji, "alike").length ? (["alike"] as const) : []),
  ...(kanji.on.length + kanji.kun.length ? (["reading"] as const) : []),
  ...(lookAlikeChoices(kanji, "gap").length ? (["gap"] as const) : []),
];

/** The same sound in the other script. */
export const kanaTwin = (
  card: KanaCard,
  cards: readonly KanaCard[],
): KanaCard | undefined =>
  cards.find((c) => c.script !== card.script && c.romaji === card.romaji);

/** The ways a kana can be asked. */
export const kanaSides = (card: KanaCard): KanaSide[] => [
  "kana",
  "sound",
  ...(kanaLookAlikes(card.kana).length ? (["alike"] as const) : []),
  "pair",
];

/** How “Mixed” asks a kanji or a kana on `day`. */
export const mixedCardSide = sideOn;

/** The choices for a kana card, from the other cards of the script its answer
 *  is in: those that look like the answer first, when it is asked among
 *  look-alikes or for its twin. */
export function kanaCardChoices(
  card: KanaCard,
  mode: KanaSide,
  cards: readonly KanaCard[],
): Choice[] {
  const answer = mode === "pair" ? kanaTwin(card, cards) : card;
  if (!answer) return [];
  const face = mode === "kana" ? "romaji" : "kana";
  const right = answer[face];
  const others = cards
    .filter((c) => c.script === answer.script)
    .map((c) => ({
      text: c[face],
      of: c[mode === "kana" ? "kana" : "romaji"],
    }));
  const near =
    mode === "alike" || mode === "pair" ? kanaLookAlikes(answer.kana) : [];
  const wrong = byHash(others, ({ text }) => `${right}:${text}`).sort(
    (a, b) => Number(near.includes(b.text)) - Number(near.includes(a.text)),
  );
  return deal(right, pickWrong(wrong, right), right);
}

const unspaced = (text: string): string => text.replace(/[\s・]/g, "");

/** Whether what was typed spells a reading. */
const spells = (typed: string, kana: string): boolean => {
  const { text, reading } = searchFor(longVowels(typed, "oo"));
  if (!text) return false;
  const spelled = unspaced(foldForSearch(kana));
  if (!reading) return unspaced(text) === spelled;
  // Each of these has a letter for each letter of the others, so they line up.
  const sound = unspaced(soundOf(kana));
  const typedKana = unspaced(kanaOf(text));
  const read = unspaced(reading);
  const readOu = unspaced(searchFor(longVowels(typed, "ou")).reading ?? "");
  return (
    read.length === sound.length &&
    [...sound].every(
      (letter, i) =>
        (letter === read[i] || letter === readOu[i]) &&
        (!"づぢ".includes(typedKana[i]!) || typedKana[i] === spelled[i]),
    )
  );
};

/** Marks a stored reading carries that are not said: the ～ of a prefix or
 *  suffix (～かい) and the brackets of a note (けっこん (する)). */
const UNSAID = /[~～〜()（）]/g;
const NOTE = /[(（][^)）]*[)）]/g;

/** The beats of a reading that are said, without its marks and note. */
const beatsOf = (kana: string): string[] =>
  moraeOf(unspaced(kana.replace(NOTE, "").replace(UNSAID, "")));

/** A beat with its voicing mark added or taken away (か and が), where there is
 *  such a kana. */
const voicedTwin = (beat: string): string | undefined => {
  const [first = "", ...rest] = beat;
  const split = first.normalize("NFD");
  const twin = split.length > 1 ? split[0]! : `${first}\u3099`.normalize("NFC");
  return twin.length === 1 && !"ゔヴ".includes(twin)
    ? twin + rest.join("")
    : undefined;
};

/** Tiles that belong to no place in the reading, mixed in with its own. */
const DECOY_TILES = 3;

/** The kana to put a word's reading together from, one beat a tile: its own and
 *  a few that are not in it, one that differs by its voicing first, the rest
 *  from the readings of `pool`. */
export function readingTiles(
  word: ReviewWord,
  pool: readonly ReviewWord[],
  seed = "",
): string[] {
  const key = `${word.date}:tiles:${seed}`;
  const own = beatsOf(word.kana);
  const twins = byHash(
    own.flatMap((beat) => voicedTwin(beat) ?? []),
    (beat) => `${key}:${beat}`,
  );
  const others = byHash(
    pool.flatMap((o) => beatsOf(o.kana)),
    (beat) => `${key}:${beat}`,
  );
  const decoys = [...new Set([...twins.slice(0, 1), ...others])]
    .filter((beat) => !own.includes(beat))
    .slice(0, DECOY_TILES);
  return byHash(
    [...own, ...decoys].map((text, i) => ({ text, i })),
    ({ text, i }) => `${key}:${i}:${text}`,
  ).map(({ text }) => text);
}

/** `ti` and `di` are ち and ぢ in one romaji and ティ and ディ in another. Asked
 *  for a reading that has ティ or ディ, they are read as it is. */
const asLoan = (typed: string, kana: string): string =>
  /[てで]ぃ/.test(foldForSearch(kana))
    ? foldForSearch(typed).replace(/([td])(?=[iīî])/g, "$1h")
    : typed;

/** Whether what was typed is the word's reading: in kana as it is spelled, or
 *  in romaji as it sounds. `zu` is both ず and づ, but `du` names づ alone. The
 *  marks that are not said may be left out, and so may a bracketed note. */
export const isReading = (typed: string, kana: string): boolean => {
  const said = typed.replace(UNSAID, "");
  return [kana, kana.replace(NOTE, "")].some((reading) =>
    [said, asLoan(said, reading)].some((way) =>
      spells(way, reading.replace(UNSAID, "")),
    ),
  );
};

/** Whether what was typed is one of a kanji's readings, on or kun: a kun
 *  reading with its okurigana (what follows the dot) or without. */
export const isKanjiReading = (
  typed: string,
  { on, kun }: Pick<ReviewKanji, "on" | "kun">,
): boolean =>
  [...on, ...kun].some((reading) => {
    const bare = reading.replace(/-/g, "");
    return [bare.replace(".", ""), bare.split(".")[0]!].some((r) =>
      isReading(typed, r),
    );
  });

/** Whether what was typed is a kana's sound: in Latin letters, in any common
 *  romaji (`shi` or `si`). を is also typed as it sounds, `o`. */
export const isSound = (typed: string, kana: string): boolean =>
  /^[a-z']+$/i.test(typed.trim()) &&
  (isReading(typed, kana) ||
    (foldForSearch(kana) === "を" && typed.trim().toLowerCase() === "o"));
