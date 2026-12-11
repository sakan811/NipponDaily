import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error plain .mjs script
import {
  committedChunks,
  corpusUses,
  fontFaceCss,
  missingCharacters,
  planChunks,
  SOURCES,
} from "../../scripts/build-web-fonts.mjs";

const ROOT = process.cwd();
const FONTS = join(ROOT, "app/assets/fonts");
const css = readFileSync(join(ROOT, "app/assets/css/web-fonts.css"), "utf8");
const files = readdirSync(FONTS).filter((f) => f.endsWith(".woff2"));

describe("the web fonts", () => {
  it("cover every character of the app and the data", () => {
    // Run `pnpm assets:web-fonts` after adding words with a new character.
    expect(missingCharacters(ROOT)).toEqual([]);
  });

  it("skip emoji-presentation characters so no chunk has an empty glyf table", () => {
    const uses = corpusUses(ROOT) as Map<number, number>;
    for (const emoji of ["🌱", "🌿", "🍃", "🌸"]) {
      expect(uses.has(emoji.codePointAt(0)!), emoji).toBe(false);
    }
  });

  it("keep the layout append-only: one new character adds one chunk and touches no other", () => {
    const existing = committedChunks(ROOT) as number[][];
    const known = new Set(existing.flat());
    let extra = 0x4e00;
    while (known.has(extra)) extra++;
    const uses = corpusUses(ROOT) as Map<number, number>;
    uses.set(extra, 1);
    const plan = planChunks(uses, existing) as number[][];
    expect(plan.slice(0, existing.length)).toEqual(existing);
    expect(plan.slice(existing.length)).toEqual([[extra]]);
    // Same rules for the old chunks, so the same file names and the same CSS.
    const before = fontFaceCss(existing).trim().split("\n\n");
    const after = fontFaceCss(plan).trim().split("\n\n");
    for (const rule of before) expect(after).toContain(rule);
    expect(after.length - before.length).toBe(Object.keys(SOURCES).length);
    // And today's data is already a fixed point.
    expect(planChunks(corpusUses(ROOT), existing)).toEqual(existing);
    // Plans the whole corpus twice: slower than the default 5s on a modest machine.
  }, 30_000);

  it("have an @font-face rule for each chunk, and no chunk without one", () => {
    const used = [...css.matchAll(/url\("\.\.\/fonts\/([^"]+)"\)/g)].map(
      (m) => m[1],
    );
    expect(used.sort()).toEqual([...files].sort());
    for (const f of used) expect(existsSync(join(FONTS, f)), f).toBe(true);
  });

  it("serve each weight of each Japanese face", () => {
    for (const s of Object.values(SOURCES) as {
      family: string;
      weight: number;
    }[])
      expect(css).toContain(
        `font-family: "${s.family}";\n  font-style: normal;\n  font-weight: ${s.weight};`,
      );
  });

  it("swap in, so text shows in the next face while a chunk loads", () => {
    const rules = css.match(/@font-face/g)!.length;
    expect(css.match(/font-display: swap;/g)!.length).toBe(rules);
  });

  it("ship with their licences", () => {
    for (const f of ["OFL-zen-old-mincho.txt", "OFL-noto-serif-jp.txt"])
      expect(existsSync(join(FONTS, f)), f).toBe(true);
  });
});
