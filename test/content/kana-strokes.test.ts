import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { KANA_ROWS } from "~/app/data/kana-guide";
import { STROKES_SOURCE } from "../../scripts/build-strokes-reference.mjs";
import { snapshotMeta } from "../../scripts/build-kana-strokes-reference.mjs";

/**
 * The stroke order of the Kana Guide (data/reference/kana-strokes.json, from
 * the same pinned KanjiVG release as the kanji strokes, by `pnpm data:kana`).
 * KANJIDIC2 has no kana to count against, so these checks hold what can be
 * held: the snapshot names its release, covers the chart and nothing else, and
 * every path starts where a stroke can.
 */
const snapshot = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, "../../data/reference/kana-strokes.json"),
    "utf8",
  ),
) as {
  meta: ReturnType<typeof snapshotMeta>;
  strokes: Record<string, string[]>;
};

const chart = KANA_ROWS.flatMap((row) => row.entries).flatMap((e) => [
  e.hiragana,
  e.katakana,
]);

describe("data/reference/kana-strokes.json", () => {
  it("records its source, licence and the release it was read from", () => {
    expect(snapshot.meta).toEqual(snapshotMeta());
    expect(snapshot.meta.licence).toMatch(/CC BY-SA 3\.0/);
    expect(snapshot.meta.file.sha256).toBe(STROKES_SOURCE.sha256);
  });

  it("holds the strokes of every kana of the chart, and no other", () => {
    expect(Object.keys(snapshot.strokes).sort()).toEqual([...chart].sort());
  });

  it.each(chart)(
    "draws %s in one or more strokes that start with a move",
    (kana) => {
      const paths = snapshot.strokes[kana]!;
      expect(paths.length).toBeGreaterThan(0);
      for (const d of paths) expect(d).toMatch(/^[Mm]\s*[\d.-]/);
    },
  );
});
