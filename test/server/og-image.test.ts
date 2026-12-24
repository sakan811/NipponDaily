import { describe, it, expect } from "vitest";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { OG_JAPANESE_FONT, OG_LATIN_FONT, ogCard } from "~~/shared/og-card";
import { OG_HEIGHT, OG_WIDTH } from "~~/shared/limits";
import { renderOgImage } from "~/server/utils/og-image";
import { WORD_ENTRIES } from "~~/shared/words";

import { ogAssets } from "../mocks/og-assets";

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const size = (png: Uint8Array) => {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return { w: v.getUint32(16), h: v.getUint32(20) };
};

/** The card as RGBA pixels, drawn exactly as `renderOgImage` draws it. */
async function pixels(entry: (typeof WORD_ENTRIES)[number]) {
  const svg = await satori(
    ogCard(entry, ogAssets.glyphs) as unknown as Parameters<typeof satori>[0],
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      fonts: [
        {
          name: OG_JAPANESE_FONT,
          data: ogAssets.japanese as unknown as ArrayBuffer,
          weight: 700,
          style: "normal",
        },
        ...ogAssets.latin.map((data) => ({
          name: OG_LATIN_FONT,
          data: data as unknown as ArrayBuffer,
          weight: 700 as const,
          style: "normal" as const,
        })),
      ],
    },
  );
  return new Resvg(svg).render().pixels;
}

describe("renderOgImage", () => {
  it.each(["2026-12-11", "2022-02-23", "2012-02-27"])(
    "keeps the charm's rim, face and level pill inside the canvas (%s)",
    async (date) => {
      const entry = WORD_ENTRIES.find((e) => e.date === date)!;
      const px = await pixels(entry);
      const at = (x: number, y: number) =>
        [
          ...px.slice((y * OG_WIDTH + x) * 4, (y * OG_WIDTH + x) * 4 + 4),
        ].join();
      const paper = at(600, 300);
      // Down the middle of the foot: silk, then the woven rim, then canvas.
      const canvas = at(600, OG_HEIGHT - 1);
      expect(canvas).not.toBe(paper);
      expect(at(4, 300)).toBe(canvas);
      const rim = at(600, OG_HEIGHT - 41);
      expect(rim).not.toBe(paper);
      expect(rim).not.toBe(canvas);
      // Nothing is written between the last line of text and the rim.
      for (let x = 60; x < OG_WIDTH - 60; x++)
        expect(at(x, OG_HEIGHT - 52), `x ${x}`).toBe(paper);
      // The level pill sits at the top right, inside the right padding.
      let inked = 0;
      for (let y = 30; y < 110; y++)
        for (let x = OG_WIDTH - 200; x < OG_WIDTH - 60; x++)
          if (at(x, y) !== paper) inked++;
      expect(inked).toBeGreaterThan(500);
    },
  );

  it("draws a 1200 by 630 PNG for a word", async () => {
    const png = await renderOgImage(
      WORD_ENTRIES.find((e) => e.date === "2026-10-01")!,
      ogAssets,
    );
    expect([...png.slice(0, 8)]).toEqual(SIGNATURE);
    expect(size(png)).toEqual({ w: 1200, h: 630 });
    expect(png.length).toBeGreaterThan(10_000);
  });

  it("draws the longest word and the longest headline without failing", async () => {
    const longestTerm = [...WORD_ENTRIES].sort(
      (a, b) => [...b.term].length - [...a.term].length,
    )[0]!;
    const longestHeadline = [...WORD_ENTRIES].sort(
      (a, b) => (b.headline ?? "").length - (a.headline ?? "").length,
    )[0]!;
    for (const e of [longestTerm, longestHeadline]) {
      const png = await renderOgImage(e, ogAssets);
      expect(size(png)).toEqual({ w: 1200, h: 630 });
    }
  });

  it("draws every kind of entry: kana only, loanword, no layer, no breakdown", async () => {
    const kinds = [
      WORD_ENTRIES.find((e) => /^\p{sc=Hiragana}+$/u.test(e.term)),
      WORD_ENTRIES.find((e) => e.stratum === "gairaigo"),
      WORD_ENTRIES.find((e) => !e.stratum),
      WORD_ENTRIES.find((e) => e.morphemes.length === 0),
    ];
    for (const e of kinds) {
      expect(e).toBeDefined();
      expect(size(await renderOgImage(e!, ogAssets))).toEqual({
        w: 1200,
        h: 630,
      });
    }
  });
});
