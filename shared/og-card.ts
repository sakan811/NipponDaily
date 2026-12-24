/**
 * The share image of one word, as a tree satori draws: an omamori
 * (brocade rim, silk face, stitched line, cord and knot) in the palette of the
 * season the word's day falls in. It shows only fields the
 * entry already has (the word, its reading, meaning, level, layer and the
 * hand-written headline) and the credit of the sources they come from, so it
 * adds no claim. Data-free: the entry is passed
 * in, so this never imports the catalogue.
 */
import type { WordEntry } from "~~/types/index";
import { CHARM_CORD, CHARM_GOLD, CHARM_INK_SOFT, CHARM_SILK } from "./charm";
import { OG_HEIGHT, OG_WIDTH } from "./limits";
import { NEUTRALS, SEASONS, seasonForDate, type SeasonPreset } from "./seasons";
import { SOURCES } from "./sources";
import { WORD_STRATA } from "./word-labels";

/** Japanese is drawn in the site's display face, Latin in its text face (which
 *  has the macron vowels, ō and ū, that romanised headlines are full of); each
 *  falls back to the other for what it lacks. */
export const OG_JAPANESE_FONT = "Zen Old Mincho";
export const OG_LATIN_FONT = "Outfit";
const JAPANESE = `${OG_JAPANESE_FONT}, ${OG_LATIN_FONT}`;
const LATIN = `${OG_LATIN_FONT}, ${OG_JAPANESE_FONT}`;

const PAPER = NEUTRALS.light[0]!.hex;
const INK = NEUTRALS.light[1]!.hex;

type Style = Record<string, string | number>;
export interface CardNode {
  type: string;
  props: {
    style?: Style;
    children?: CardNode | CardNode[] | string;
  };
}

const el = (
  style: Style,
  children?: CardNode | CardNode[] | string,
): CardNode => ({
  type: "div",
  props: { style: { display: "flex", ...style }, children },
});

/** Whether every character of `text` is one the card's fonts can draw
 *  (`server/assets/og/glyphs.json`, built by `pnpm assets:og-font`). */
export function canDraw(text: string, glyphs: ReadonlySet<string>): boolean {
  return [...text].every((c) => glyphs.has(c) || /\s/.test(c));
}

/** A reading or a list spelling as the card draws it: a source's fullwidth
 *  tilde (らい～, ～円) becomes the wave dash the font has. The same mark, not a
 *  change of the word. */
export const displayKana = (kana: string): string => kana.replace(/～/g, "〜");

/** Whose data the card shows, under the charm, as `shared/sources.ts` names it. */
const { origin: LEVELS } = SOURCES["jlpt-word-list"];
const CREDIT = [
  `Word data: ${SOURCES.edrdg.short} (${SOURCES.edrdg.holderShort}), ${SOURCES.edrdg.licence.name}`,
  `Level: ${LEVELS.name}, ${LEVELS.licence.name}`,
  `Etymology: ${SOURCES.wiktionary.short}, ${SOURCES.wiktionary.licence.name}`,
].join(" · ");

/** The charm in the picture: its box, and the same parts as `.charm` in
 *  tailwind.css, drawn for a canvas this size. */
const CHARM = {
  left: 18,
  top: 40,
  right: OG_WIDTH - 18,
  bottom: OG_HEIGHT - 32,
  rim: 18,
  chamfer: 58,
  foot: 14,
  stitch: 9,
};
/** Space between the canvas edge and the text, clear of the stitched line. */
const TEXT_X = 75;
const TEXT_WIDTH = OG_WIDTH - 2 * TEXT_X;

/** The word is drawn as large as the card allows: long loanwords shrink. */
export function termFontSize(term: string): number {
  const chars = [...term].length;
  return Math.max(80, Math.min(178, Math.floor(TEXT_WIDTH / chars)));
}

/** The season the word's day falls in (Japan's calendar), as in the site's look. */
export function cardSeason(date: string) {
  return SEASONS[seasonForDate(new Date(`${date}T00:00:00+09:00`))];
}

/** The charm's outline, `inset` px inside its edge: bevelled top corners and a
 *  round foot. The bevel keeps an even width all the way round. */
function charmPath(inset: number): string {
  const l = CHARM.left + inset;
  const r = CHARM.right - inset;
  const t = CHARM.top + inset;
  const b = CHARM.bottom - inset;
  const c = CHARM.chamfer - inset * (2 - Math.SQRT2);
  const f = Math.max(2, CHARM.foot - inset);
  return `M${l + c} ${t}H${r - c}L${r} ${t + c}V${b - f}Q${r} ${b} ${r - f} ${b}H${l + f}Q${l} ${b} ${l} ${b - f}V${t + c}Z`;
}

/** The threads woven through each season's rim, as one tile of a pattern: the
 *  motifs of `--charm-weave` in tailwind.css, at the size of a preview. */
const SNOW = {
  w: 18,
  h: 18,
  svg: '<circle cx="5" cy="5" r="2.2"/><circle cx="14" cy="14" r="1.5" opacity=".6"/>',
};
const WEAVES: Record<
  SeasonPreset["id"],
  { w: number; h: number; svg: string }
> = {
  sakura: {
    w: 12,
    h: 12,
    svg: '<circle cx="3" cy="3" r="1.8"/><circle cx="9" cy="9" r="1.8" opacity=".6"/>',
  },
  spring: {
    w: 14,
    h: 24,
    svg: '<path d="M0 0L14 24M14 0L0 24" fill="none" stroke-width="1.6"/>',
  },
  summer: {
    w: 24,
    h: 12,
    svg: '<path d="M2 12a10 10 0 0 1 20 0M7 12a5 5 0 0 1 10 0" fill="none" stroke-width="1.8"/>',
  },
  autumn: {
    w: 14,
    h: 14,
    svg: '<path d="M0 0L14 14M14 0L0 14" fill="none" stroke-width="1.6"/>',
  },
  christmas: SNOW,
  winter: SNOW,
};

/** Everything on the card but its text, as one SVG picture. */
function charmArt(season: SeasonPreset): string {
  const { primary, secondary } = season.palette.light;
  const weave = WEAVES[season.id];
  const cord = season.id === "sakura" ? CHARM_GOLD : secondary.hex;
  const scale = 3.1;
  const cordX = (OG_WIDTH - CHARM_CORD.width * scale) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}"><defs>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${CHARM_SILK}" stop-opacity=".22"/><stop offset=".5" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".22"/></linearGradient>
<pattern id="weave" width="${weave.w}" height="${weave.h}" patternUnits="userSpaceOnUse"><g fill="${CHARM_SILK}" stroke="${CHARM_SILK}" stroke-width="0" opacity=".55">${weave.svg}</g></pattern></defs>
<rect width="100%" height="100%" fill="${PAPER}"/><rect width="100%" height="100%" fill="${primary.hex}" opacity=".12"/>
<path d="${charmPath(0)}" fill="${primary.hex}"/><path d="${charmPath(0)}" fill="url(#sheen)"/><path d="${charmPath(0)}" fill="url(#weave)"/>
<path d="${charmPath(CHARM.rim)}" fill="${CHARM_SILK}"/>
<path d="${charmPath(CHARM.rim + CHARM.stitch)}" fill="none" stroke="${primary.hex}" stroke-opacity=".45" stroke-width="2.5" stroke-dasharray="11 8"/>
<g transform="translate(${cordX} 0) scale(${scale})" stroke="${cord}" fill="${cord}"><path d="${CHARM_CORD.loop.d}" fill="none" stroke-width="${CHARM_CORD.loop.width}"/><path d="${CHARM_CORD.knot}" stroke="none"/><path d="${CHARM_CORD.tails.d}" stroke-width="${CHARM_CORD.tails.width}" stroke-linecap="round"/></g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** `glyphs` is what the fonts can draw; a headline they cannot draw is left
 *  out rather than shown with empty boxes. Without it everything is drawn. */
export function ogCard(
  entry: WordEntry,
  glyphs?: ReadonlySet<string>,
): CardNode {
  const season = cardSeason(entry.date);
  const { primary, secondary } = season.palette.light;
  const layer = entry.stratum ? WORD_STRATA[entry.stratum] : undefined;

  const pill = (text: string, color: string, filled = false) =>
    el(
      {
        padding: "6px 18px",
        borderRadius: 999,
        border: `2px solid ${color}`,
        backgroundColor: filled ? color : "transparent",
        color: filled ? CHARM_SILK : INK,
        fontSize: 26,
      },
      text,
    );

  return el(
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      backgroundImage: `url("${charmArt(season)}")`,
      backgroundSize: `${OG_WIDTH}px ${OG_HEIGHT}px`,
      color: INK,
      fontFamily: LATIN,
      fontWeight: 700,
      boxSizing: "border-box",
      flexDirection: "column",
      padding: `80px ${TEXT_X}px 6px ${TEXT_X}px`,
    },
    [
      // The text ends at the stitched line; the credit is on the canvas.
      el(
        {
          flexDirection: "column",
          justifyContent: "space-between",
          height: 480,
          marginBottom: 41,
        },
        [
          el({ justifyContent: "space-between", alignItems: "center" }, [
            el(
              { fontSize: 32, color: primary.hex, letterSpacing: 1 },
              "NipponDaily",
            ),
            // No date: a word is not told by its day (Core theme).
            pill(entry.level, primary.hex, true),
          ]),
          el({ flexDirection: "column" }, [
            el(
              {
                fontSize: termFontSize(entry.term),
                lineHeight: 1.05,
                color: INK,
                fontFamily: JAPANESE,
              },
              displayKana(entry.term),
            ),
            el({ alignItems: "center", gap: 20, marginTop: 6 }, [
              // A word written in kana only would show the same text twice.
              ...(entry.kana === entry.term
                ? []
                : [
                    el(
                      {
                        fontSize: 50,
                        color: primary.hex,
                        fontFamily: JAPANESE,
                      },
                      displayKana(entry.kana),
                    ),
                  ]),
              ...(layer
                ? [pill(`${layer.native} ${layer.label}`, secondary.hex)]
                : []),
            ]),
            el(
              {
                fontSize: 38,
                marginTop: 10,
                lineClamp: 2,
              },
              entry.meaning,
            ),
          ]),
          !entry.headline || (glyphs && !canDraw(entry.headline, glyphs))
            ? el({})
            : el(
                {
                  fontSize: 29,
                  lineHeight: 1.3,
                  color: CHARM_INK_SOFT,
                  lineClamp: 3,
                },
                entry.headline,
              ),
        ],
      ),
      el(
        {
          fontSize: 17,
          lineHeight: 1,
          color: CHARM_INK_SOFT,
          justifyContent: "center",
        },
        CREDIT,
      ),
    ],
  );
}
