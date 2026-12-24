import { KANA_SCRIPTS, type KanaScript } from "../data/kana-guide";
import { KANJI_DECKS } from "./learn";

/** A chip of a `LinkRow`. */
export interface LinkChoice {
  id: string;
  label: string;
  to: string;
  current: boolean;
  /** Said before the label by a screen reader, where it is a bare number. */
  before?: string;
  /** How many cards it has left today. */
  left?: number;
}

/** The school grades as links; no grade is every kanji. */
export const gradeChoices = (
  picked: string | undefined,
  linkTo: (grade?: string) => string,
): LinkChoice[] =>
  KANJI_DECKS.map(({ id, label, numbered }) => ({
    id,
    label,
    before: numbered ? "Grade" : undefined,
    to: linkTo(id === "all" ? undefined : id),
    current: (picked ?? "all") === id,
  }));

/** The two scripts as links; no script is both. */
export const scriptChoices = (
  picked: KanaScript | undefined,
  linkTo: (script?: KanaScript) => string,
): LinkChoice[] => [
  { id: "both", label: "Both", to: linkTo(), current: !picked },
  ...KANA_SCRIPTS.map((script) => ({
    id: script,
    label: script === "hiragana" ? "Hiragana" : "Katakana",
    to: linkTo(script),
    current: picked === script,
  })),
];
