import { describe, expect, it } from "vitest";
import { css } from "../helpers/css-tokens";
import { matches, walk } from "../helpers/repo";

/**
 * The look is dressed by the season (the Colour and shape chapter), so pages
 * and components name a token and never a colour or a typeface of their own:
 * one typed in place would stay the same when the season, or the mode, turns.
 * How the tokens read on each other is `contrast`'s to check.
 */

const files = walk("app", [".vue", ".ts"]);

/** A `#` that names a place or a slot: a link, an SVG `url()`, `<template>`. */
const NOT_IN_LINK =
  /(?<!\b(?:href|to)(?:="[^"\n]*|='[^'\n]*|:\s*["'`][^"'`\n]*))/;
const NOT_IN_URL = /(?<!url\(["']?)/;
const NOT_A_SLOT = /(?<!<template\b[^>"]*(?:"[^"]*"[^>"]*)*\s)/;
const HEX = /(?<![&\w])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b/;
const COLOUR_FUNCTION =
  /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\bcolor\(\s*(?:from|srgb|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz)/;

const NAMED =
  "(?:white|black|red|green|blue|yellow|orange|purple|pink|gr[ae]y|silver|gold|brown|navy|teal|maroon|olive|lime|aqua|cyan|magenta|fuchsia|crimson|indigo|violet|coral|salmon|khaki|beige|ivory|tomato|orchid|plum|tan)(?![\\w-])";
const PREFIX =
  "(?:bg|text|border(?:-[xytrblse])?|ring|ring-offset|inset-ring|fill|stroke|from|via|to|divide|outline|decoration|accent|caret|shadow|inset-shadow|drop-shadow|placeholder)";

// Named colours in a stylesheet value, an SVG attribute or an arbitrary class.
// `color="gray"` and `color: "gray"` are component props, so neither counts.
const NAMED_DECLARATION = new RegExp(
  `(?<![\\w-])(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|stop-color|box-shadow):[^;"'\\n{}]*?(?<![\\w-])${NAMED}`,
);
const NAMED_ATTRIBUTE = new RegExp(
  `(?<![\\w-])(?:fill|stroke|stop-color|flood-color)=["']${NAMED}["']`,
);
const NAMED_ARBITRARY = new RegExp(`(?<![\\w-])${PREFIX}-\\[${NAMED}\\]`);

/** One pattern that finds what any of `parts` does. */
const anyOf = (flags: string, ...parts: RegExp[]) =>
  new RegExp(parts.map((p) => p.source).join("|"), flags);

const RAW_COLOUR = anyOf(
  "gi",
  new RegExp(
    [NOT_IN_LINK, NOT_IN_URL, NOT_A_SLOT, HEX].map((p) => p.source).join(""),
  ),
  COLOUR_FUNCTION,
  NAMED_DECLARATION,
  NAMED_ATTRIBUTE,
  NAMED_ARBITRARY,
);
const COLOUR_CLASS = new RegExp(
  `(?<![\\w-])${PREFIX}-([a-z]+)-\\d{2,3}(?![\\w-])`,
  "g",
);

const OWN_FONT = anyOf(
  "g",
  /font-family:(?!\s*(?:var\(--font-|inherit))[^;\n]*/,
  /(?:fontFamily\s*[:=]\s*|font-family=)["'`](?!var\(--font-|inherit)[^"'`\n]*/,
  // The `font` shorthand with a size, so it names a family too.
  /(?<![\w-])font:(?![^;\n}]*var\(--font-)(?=[^;\n}]*\d(?:px|rem|em|pt|%))[^;\n}]*/,
  // `font-[600]` is a weight.
  /font-\[(?!\d+\])[^\]]*\]/,
);

/** The families the stylesheet maps to tokens, and the paper-and-ink neutral. */
const FAMILIES = new Set([
  "stone",
  ...[...css.matchAll(/--color-([a-z]+)-\d+:\s*var\(/g)].map((m) => m[1]!),
]);

describe("the look comes from the tokens", () => {
  it("knows a colour or a typeface typed in place when it sees one", () => {
    const hits = (re: RegExp, text: string) => [...text.matchAll(re)].length;
    for (const own of [
      "color: #fff;",
      "fill='#a1b2c3'",
      "bg-[rgb(0 0 0)]",
      "color: white;",
      "border: 1px solid red;",
      'fill="black"',
      "bg-[red]",
      "color(display-p3 1 0 0)",
      '<template><p style="color: #fff">',
    ])
      expect(hits(RAW_COLOUR, own), own).toBe(1);
    for (const fine of [
      'to="/kana#add"',
      'href: "#add"',
      "href='#add'",
      "url(#fade)",
      "<template #add>",
      '<template v-if="n > 1" #add>',
      "&#8212;",
      "var(--primary-500)",
      'color="gray"',
      'color: "neutral"',
      "white-space: nowrap;",
    ])
      expect(hits(RAW_COLOUR, fine), fine).toBe(0);
    for (const own of [
      "font-family: Georgia, serif;",
      'fontFamily: "Arial"',
      'font-family="Georgia"',
      "font: 12px Arial;",
      "font-[Georgia]",
    ])
      expect(hits(OWN_FONT, own), own).toBe(1);
    for (const fine of [
      "font-family: var(--font-serif);",
      "font: inherit;",
      "font: 12px var(--font-serif);",
      "font-[600]",
    ])
      expect(hits(OWN_FONT, fine), fine).toBe(0);
    for (const own of ["drop-shadow", "inset-shadow", "inset-ring"])
      expect(`${own}-red-500`.match(COLOUR_CLASS)).toEqual([`${own}-red-500`]);
    expect("dark:bg-blue-500/10".match(COLOUR_CLASS)).toEqual(["bg-blue-500"]);
    expect(FAMILIES).toContain("primary");
    expect(FAMILIES).not.toContain("blue");
  });

  it("no page or component types a colour", () => {
    expect(matches(files, RAW_COLOUR)).toEqual([]);
  });

  it("no class names a colour family the palette does not hold", () => {
    expect(
      matches(files, COLOUR_CLASS).filter(
        (hit) => !FAMILIES.has(/-([a-z]+)-\d+$/.exec(hit)![1]!),
      ),
    ).toEqual([]);
  });

  it("no page or component types a typeface", () => {
    expect(matches(files, OWN_FONT)).toEqual([]);
  });
});
