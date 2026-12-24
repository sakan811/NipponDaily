import { describe, it, expect } from "vitest";
import {
  canDraw,
  displayKana,
  cardSeason,
  ogCard,
  termFontSize,
  type CardNode,
} from "~~/shared/og-card";
import { OG_HEIGHT, OG_WIDTH } from "~~/shared/limits";
import { CHARM_CORD, CHARM_GOLD, CHARM_SILK } from "~~/shared/charm";
import { SEASONS } from "~~/shared/seasons";
import { SOURCES } from "~~/shared/sources";
import { WORD_ENTRIES } from "~~/shared/words";

const textOf = (n: CardNode | string | undefined): string[] => {
  if (n === undefined) return [];
  if (typeof n === "string") return [n];
  const c = n.props.children;
  return Array.isArray(c) ? c.flatMap(textOf) : textOf(c);
};

const entry = WORD_ENTRIES.find((e) => e.term === "電話")!;

/** The picture behind the text, as the SVG it was written from. */
const artOf = (e: typeof entry): string => {
  const image = String(ogCard(e).props.style!.backgroundImage);
  return decodeURIComponent(
    image.replace(/^url\("data:image\/svg\+xml;utf8,|"\)$/g, ""),
  );
};

describe("the share card", () => {
  it("is 1200 by 630", () => {
    expect(OG_WIDTH).toBe(1200);
    expect(OG_HEIGHT).toBe(630);
    const root = ogCard(entry).props.style!;
    expect(root.width).toBe(1200);
    expect(root.height).toBe(630);
  });

  it("sizes the root with its border and padding inside 1200 by 630", () => {
    expect(ogCard(entry).props.style!.boxSizing).toBe("border-box");
  });

  it("shows the word's own fields and nothing else", () => {
    const text = textOf(ogCard(entry));
    expect(text).toEqual(
      expect.arrayContaining([
        "NipponDaily",
        entry.level,
        entry.term,
        entry.kana,
        entry.meaning,
        entry.headline,
      ]),
    );
    expect(text).toContain("漢語 Sino-Japanese");
    // A word is not told by its day (Core theme).
    expect(text.join(" ")).not.toContain(entry.date);
  });

  it("credits the sources of what it shows, as shared/sources.ts names them", () => {
    const credit = textOf(ogCard(entry)).at(-1);
    for (const { short, licence } of [SOURCES.edrdg, SOURCES.wiktionary]) {
      expect(credit).toContain(short);
      expect(credit).toContain(licence.name);
    }
    expect(credit).toContain(SOURCES["jlpt-word-list"].origin.name);
  });

  it("leaves the layer out when the entry states none", () => {
    const text = textOf(ogCard({ ...entry, stratum: undefined }));
    expect(
      text.some((t) => /Sino-Japanese|Native|Loanword|Hybrid/.test(t)),
    ).toBe(false);
  });

  it("uses the palette of the season the day falls in", () => {
    expect(cardSeason("2026-10-01").id).toBe("autumn");
    expect(cardSeason("2025-04-01").id).toBe("sakura");
    expect(cardSeason("2025-07-31").id).toBe("summer");
    expect(cardSeason("2025-12-01").id).toBe("winter");
    expect(cardSeason("2025-12-15").id).toBe("christmas");
    expect(cardSeason("2025-03-01").id).toBe("spring");
    const art = artOf({ ...entry, date: "2026-10-01" });
    expect(art).toContain(SEASONS.autumn.palette.light.primary.hex);
  });

  it("is a charm: a silk face in a woven rim, stitched and hung from the cord", () => {
    const art = artOf(entry);
    expect(art).toContain(`fill="${CHARM_SILK}"`);
    expect(art).toContain("url(#weave)");
    expect(art).toContain("stroke-dasharray");
    for (const d of [CHARM_CORD.loop.d, CHARM_CORD.knot, CHARM_CORD.tails.d])
      expect(art).toContain(d);
  });

  it("weaves and hangs each season's charm in its own way", () => {
    const days = ["04-20", "04-05", "07-31", "10-01", "12-15", "01-10"];
    const arts = days.map((d) => artOf({ ...entry, date: `2025-${d}` }));
    expect(new Set(arts).size).toBe(days.length);
    // Sakura keeps the gold cord; the others dye it.
    expect(arts.map((a) => a.includes(CHARM_GOLD))).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it("draws the charm without fetching anything", () => {
    const refs = artOf(entry).match(/(?:href|src|url)[=(]"?[^")]*/g) ?? [];
    expect(refs.every((r) => r.startsWith("url(#"))).toBe(true);
  });

  it("leaves out a headline the fonts cannot draw, and keeps the rest of the card", () => {
    const glyphs = new Set([...entry.term, ...entry.kana, ...entry.meaning]);
    const text = textOf(ogCard(entry, glyphs));
    expect(text).not.toContain(entry.headline);
    expect(text).toContain(entry.term);
    expect(textOf(ogCard(entry))).toContain(entry.headline);
  });

  it("checks characters, ignoring whitespace", () => {
    const glyphs = new Set(["a", "b"]);
    expect(canDraw("a b", glyphs)).toBe(true);
    expect(canDraw("a ɸ", glyphs)).toBe(false);
  });

  it("draws a source's fullwidth tilde as the wave dash its font has", () => {
    expect(displayKana("らい～")).toBe("らい〜");
    expect(displayKana("ひびき")).toBe("ひびき");
  });

  it("shrinks long words to fit and never below a readable size", () => {
    expect(termFontSize("手")).toBe(178);
    expect(termFontSize("電話")).toBe(178);
    expect(termFontSize("スーパーマーケット")).toBeLessThan(150);
    expect(termFontSize("あ".repeat(40))).toBe(80);
    for (const e of WORD_ENTRIES)
      expect(termFontSize(e.term) * [...e.term].length).toBeLessThanOrEqual(
        1050,
      );
  });
});
