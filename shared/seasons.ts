import type { SeasonId } from "../types/index";
import { MONTH_SHORT } from "./catalogue";
import { andList } from "./count";
import { JST_OFFSET_MS, toJst } from "./jst";

/**
 * Single source of truth for NipponDaily's seasonal presets — shared by the
 * season check in the browser (`useSiteTheme`), the season button, the
 * pre-hydration script in nuxt.config.ts, and the Color Palette docs page. The
 * season is a pure function of the date in Japan (`seasonForDate`), so nothing
 * is stored or fetched for it. The actual CSS values live in
 * app/assets/css/tailwind.css; test/unit/seasons-css-sync.test.ts fails if a
 * swatch below drifts from it.
 *
 * To add a season: add its [data-season="..."] palette + shape blocks to
 * tailwind.css, then add it here (and to the SeasonId union).
 */

export interface Swatch {
  /** Pigment / colour name shown in the docs. */
  name: string;
  /** The family's 500 value, lowercase #rrggbb. */
  hex: string;
}

export type PaletteRole =
  "primary" | "secondary" | "success" | "warning" | "error";

export const PALETTE_ROLES: readonly PaletteRole[] = [
  "primary",
  "secondary",
  "success",
  "warning",
  "error",
];

export type SeasonPalette = Record<PaletteRole, Swatch>;

/** A run of days inside one month (JST, both ends inclusive). */
export interface DayWindow {
  /** Calendar month, 1-12. */
  month: number;
  /** First day of the run, 1-31. */
  from: number;
  /** Last day of the run, 1-31. */
  to: number;
}

export interface SeasonPreset {
  id: SeasonId;
  label: string;
  /** Emoji for light / dark mode, matching .season-glyph in tailwind.css. */
  glyph: { light: string; dark: string };
  /** Whole calendar months (1-12, Japan Standard Time) this preset owns;
   *  empty for a preset that only has a `window`. */
  months: readonly number[];
  /** Days that belong to this preset whichever preset owns their month: a
   *  window wins over the month table. A preset has months, a window, or both. */
  window?: DayWindow;
  /** One-line description of the palette + shape language. */
  motif: string;
  palette: { light: SeasonPalette; dark: SeasonPalette };
}

// Semantic sets shared by several seasons (the base :root / .dark values).
const BASE_LIGHT_STATES = {
  success: { name: "Herbal Green", hex: "#559e4e" },
  warning: { name: "Sunset Gold", hex: "#d88b27" },
  error: { name: "Vermilion", hex: "#e03e3e" },
} satisfies Partial<SeasonPalette>;

const BASE_DARK_STATES = {
  success: { name: "Emerald", hex: "#10b981" },
  warning: { name: "Yellow", hex: "#eab308" },
  error: { name: "Rose", hex: "#f43f5e" },
} satisfies Partial<SeasonPalette>;

export const SEASONS: Record<SeasonId, SeasonPreset> = {
  spring: {
    id: "spring",
    label: "Spring (haru)",
    glyph: { light: "🌱", dark: "🌿" },
    months: [3, 4, 5],
    motif:
      "Wakakusa young-leaf green and nanohana canola gold; asanoha hemp-leaf brocade weave, drifting spring leaves.",
    palette: {
      light: {
        primary: { name: "Wakakusa Green", hex: "#3d7d3a" },
        secondary: { name: "Nanohana Gold", hex: "#c89619" },
        ...BASE_LIGHT_STATES,
      },
      dark: {
        primary: { name: "Wakaba Leaf", hex: "#3aad5f" },
        secondary: { name: "Nanohana Moon", hex: "#d4a626" },
        ...BASE_DARK_STATES,
      },
    },
  },
  sakura: {
    id: "sakura",
    label: "Sakura (hanami)",
    glyph: { light: "🌸", dark: "🌸" },
    months: [],
    // Peak hanami (cherry-blossom viewing) fortnight in Japan.
    window: { month: 4, from: 1, to: 15 },
    motif:
      "Cherry-blossom rose and sage; kinran gold-dot brocade weave, falling cherry petals.",
    palette: {
      light: {
        primary: { name: "Deep Rose", hex: "#d2385a" },
        secondary: { name: "Sage Leaf", hex: "#7e957a" },
        ...BASE_LIGHT_STATES,
      },
      dark: {
        primary: { name: "Luminous Teal", hex: "#16b385" },
        secondary: { name: "Evening Orchid", hex: "#a957a9" },
        ...BASE_DARK_STATES,
      },
    },
  },
  summer: {
    id: "summer",
    label: "Summer (natsu)",
    glyph: { light: "🎐", dark: "🎆" },
    months: [6, 7, 8],
    motif:
      "Asagi sea-teal and asagao violet; seigaiha wave brocade weave, rising bubbles by day and fireflies by night.",
    palette: {
      light: {
        primary: { name: "Asagi Sea-Teal", hex: "#1a7f95" },
        secondary: { name: "Asagao Violet", hex: "#7a5cc0" },
        ...BASE_LIGHT_STATES,
      },
      dark: {
        primary: { name: "Lagoon Aqua", hex: "#1fa9bf" },
        secondary: { name: "Twilight Asagao", hex: "#9a7ee0" },
        ...BASE_DARK_STATES,
      },
    },
  },
  autumn: {
    id: "autumn",
    label: "Autumn (koyo)",
    glyph: { light: "🍁", dark: "🎑" },
    months: [9, 10, 11],
    motif:
      "Momiji red-orange and ginkgo gold; hishi diamond brocade weave, falling maple leaves, tsukimi moon at night.",
    palette: {
      light: {
        primary: { name: "Momiji", hex: "#d26b38" },
        secondary: { name: "Icho Gold", hex: "#d1911f" },
        success: { name: "Matcha", hex: "#6da446" },
        warning: { name: "Kabocha", hex: "#cc751e" },
        error: { name: "Kurenai", hex: "#d02539" },
      },
      dark: {
        primary: { name: "Ember", hex: "#b35516" },
        secondary: { name: "Burnished Ginkgo", hex: "#a8781f" },
        success: { name: "Forest Moss", hex: "#48a630" },
        warning: { name: "Ember Amber", hex: "#e89417" },
        error: { name: "Garnet", hex: "#c62f48" },
      },
    },
  },
  christmas: {
    id: "christmas",
    label: "Christmas (kurisumasu)",
    glyph: { light: "🎄", dark: "⭐" },
    months: [],
    // In Japan the decorations come down on the 25th, when New Year's go up.
    window: { month: 12, from: 15, to: 25 },
    motif:
      "Matsu pine green and akane madder red; snow-and-star brocade weave, falling snow with the odd star by night.",
    palette: {
      light: {
        primary: { name: "Matsu Green", hex: "#1f6b45" },
        secondary: { name: "Akane Madder", hex: "#a8233f" },
        ...BASE_LIGHT_STATES,
      },
      dark: {
        primary: { name: "Moonlit Pine", hex: "#3da371" },
        secondary: { name: "Nanten Berry", hex: "#d1566e" },
        ...BASE_DARK_STATES,
      },
    },
  },
  winter: {
    id: "winter",
    label: "Winter (fuyu)",
    glyph: { light: "❄️", dark: "❄️" },
    months: [12, 1, 2],
    motif:
      "Ai indigo and silver wisteria; snow-flecked brocade weave, falling snow.",
    palette: {
      light: {
        primary: { name: "Ai Indigo", hex: "#34568f" },
        secondary: { name: "Fuji-nezumi", hex: "#938fba" },
        ...BASE_LIGHT_STATES,
      },
      dark: {
        primary: { name: "Moonlit Ice", hex: "#5b8fd6" },
        secondary: { name: "Silver Wisteria", hex: "#a39fc9" },
        ...BASE_DARK_STATES,
      },
    },
  },
};

/** Implemented presets, in calendar order starting from spring. */
export const SEASON_IDS = [
  "spring",
  "sakura",
  "summer",
  "autumn",
  "christmas",
  "winter",
] as const satisfies readonly SeasonId[];

/** Season used when a date maps to no preset (the base :root palette). */
export const DEFAULT_SEASON: SeasonId = "sakura";

export function isSeasonId(value: unknown): value is SeasonId {
  return (
    typeof value === "string" &&
    (SEASON_IDS as readonly string[]).includes(value)
  );
}

/** "Autumn (koyo)" -> "Autumn": the name without its romanised gloss. */
export const seasonName = (id: SeasonId): string =>
  SEASONS[id].label.replace(/\s*\(.*\)$/, "");

/** "spring, summer, autumn, christmas and winter": every season's name as
 *  prose lists them. */
export const seasonsText = (): string =>
  andList(SEASON_IDS.map((id) => seasonName(id).toLowerCase()));

/** "Mar–May": the first and last of a season's months, three letters each
 *  (a one-month season is just "Dec"). */
export function monthsText(months: readonly number[]): string {
  const abbr = (m: number | undefined) => MONTH_SHORT[(m ?? 1) - 1] ?? "";
  const first = abbr(months[0]);
  const last = abbr(months[months.length - 1]);
  return first === last ? first : `${first}–${last}`;
}

/** "Dec 15–25": a day window. */
function windowText(w: DayWindow): string {
  return `${MONTH_SHORT[w.month - 1] ?? ""} ${w.from}–${w.to}`;
}

/** A preset's calendar for the docs: its window if it has one, else its
 *  months. */
export const seasonSpanText = (preset: SeasonPreset): string =>
  preset.window ? windowText(preset.window) : monthsText(preset.months);

const SEASON_BY_MONTH = new Map<number, SeasonId>(
  SEASON_IDS.flatMap((id) => SEASONS[id].months.map((m) => [m, id] as const)),
);

/** The season of each month, January first (index 0) to December (index 11).
 *  The pre-hydration script embeds this, so the page's first paint already has
 *  the right season without a request. */
export const SEASON_BY_MONTH_INDEX: readonly SeasonId[] = Array.from(
  { length: 12 },
  (_, i) => SEASON_BY_MONTH.get(i + 1) ?? DEFAULT_SEASON,
);

/** Every day window, with its season; they win over the month table. */
const SEASON_WINDOWS: readonly (DayWindow & { id: SeasonId })[] =
  SEASON_IDS.flatMap((id) => {
    const w = SEASONS[id].window;
    return w ? [{ id, ...w }] : [];
  });

/** The preset for `date` in JST: a day window first, else the month's. */
export function seasonForDate(date: Date = new Date()): SeasonId {
  const jst = toJst(date);
  const month = jst.getUTCMonth() + 1;
  const day = jst.getUTCDate();
  const hit = SEASON_WINDOWS.find(
    (w) => w.month === month && day >= w.from && day <= w.to,
  );
  return hit?.id ?? SEASON_BY_MONTH.get(month) ?? DEFAULT_SEASON;
}

/**
 * Plain JavaScript (an IIFE body) that sets `data-season` on <html> before
 * first paint: the reader's own pick if `localStorage[choiceKey]` names a
 * season, else the one for today in Japan. It needs no request and
 * survives blocked storage. `nuxt.config.ts` inlines it into <head>;
 * `test/unit/season-boot.test.ts` runs it. Everything it uses is embedded, so
 * it must stay free of imports.
 */
export function seasonBootScript(choiceKey: string): string {
  return `try {
  const seasons = ${JSON.stringify(SEASON_IDS)};
  const byMonth = ${JSON.stringify(SEASON_BY_MONTH_INDEX)};
  const windows = ${JSON.stringify(SEASON_WINDOWS)};
  let choice = null;
  try { choice = localStorage.getItem(${JSON.stringify(choiceKey)}); } catch (_) {}
  const now = new Date(Date.now() + ${JST_OFFSET_MS});
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  let season = byMonth[month];
  for (const w of windows) {
    if (w.month === month + 1 && day >= w.from && day <= w.to) season = w.id;
  }
  document.documentElement.setAttribute('data-season', seasons.indexOf(choice) !== -1 ? choice : season);
} catch (_) {}`;
}

/** The neutral family is the shared canvas — identical in every season. */
export const NEUTRALS: { light: Swatch[]; dark: Swatch[] } = {
  light: [
    { name: "Cream Washi", hex: "#fdfbf7" },
    { name: "Bark Brown", hex: "#2e231c" },
  ],
  dark: [
    { name: "Midnight Slate", hex: "#0b0e14" },
    { name: "Ice Silver", hex: "#f3f5fa" },
  ],
};
