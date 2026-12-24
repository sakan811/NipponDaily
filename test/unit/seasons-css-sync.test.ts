import { describe, it, expect } from "vitest";
import {
  NEUTRALS,
  PALETTE_ROLES,
  SEASON_IDS,
  SEASONS,
} from "~~/shared/seasons";
import { CHARM_GOLD, CHARM_INK_SOFT, CHARM_SILK } from "~~/shared/charm";
import { blockVars, css, resolveVars } from "../helpers/css-tokens";

/**
 * shared/seasons.ts mirrors the 500 value of every palette family per
 * season/mode (it feeds the docs page and the season button). This resolves the
 * real cascade in tailwind.css and fails if the two ever drift apart.
 */
describe("shared/seasons.ts ↔ tailwind.css", () => {
  for (const id of SEASON_IDS) {
    for (const mode of ["light", "dark"] as const) {
      it(`${id} (${mode}) swatches match the CSS`, () => {
        const vars = resolveVars(id, mode);
        for (const role of PALETTE_ROLES) {
          expect(vars[`--${role}-500`]?.toLowerCase(), `${role}-500`).toBe(
            SEASONS[id].palette[mode][role].hex,
          );
        }
      });
    }
  }

  it("the charm's silk and gold thread match the CSS", () => {
    const vars = blockVars(":root");
    expect(vars["--charm-face"]).toBe(CHARM_SILK);
    expect(vars["--charm-gold"]).toBe(CHARM_GOLD);
    expect(vars["--charm-ink-soft"]).toBe(CHARM_INK_SOFT);
  });

  it("neutral canvas swatches exist in the CSS", () => {
    for (const { hex } of [...NEUTRALS.light, ...NEUTRALS.dark]) {
      expect(css.toLowerCase()).toContain(hex);
    }
  });

  it("defines unified gakugyō-jōju omamori corner-shape silhouettes in :root", () => {
    const start = css.indexOf("@supports (corner-shape: bevel) {");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("\n}", start));
    const at = block.indexOf("  :root {");
    expect(at).toBeGreaterThan(-1);
    const body = block.slice(at, block.indexOf("  }", at));
    for (const role of ["panel", "button", "badge"]) {
      expect(body, `:root --corner-${role}`).toContain(`--corner-${role}:`);
    }
  });

  it("defines unified omamori shape tokens and a glyph for every season", () => {
    const root = blockVars(":root");
    for (const token of ["--shape-button", "--shape-badge"]) {
      expect(root).toHaveProperty(token);
    }
    for (const id of SEASON_IDS) {
      expect(css, `${id} season-glyph`).toContain(
        `[data-season="${id}"] .season-glyph::before`,
      );
    }
  });
});
