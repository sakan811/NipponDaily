import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { JLPT_LEVELS, referenceFile } from "~~/shared/jlpt";
import { posCodes } from "~~/shared/stored-words";
// @ts-expect-error — plain .mjs module without type declarations
import { JMDICT_SOURCE } from "../../scripts/lib/jmdict.mjs";
// @ts-expect-error — plain .mjs module without type declarations
import { buildPosReference } from "../../scripts/build-pos-reference.mjs";

/**
 * data/reference/pos.json pairs JMdict's part-of-speech codes with the
 * descriptions its DOCTYPE gives them; the entries store the codes. The pinned
 * JMdict file is not in CI, so these checks read the committed table against
 * the level snapshots (which spell the descriptions out) and the entries.
 */

const ROOT = resolve(import.meta.dirname, "../..");
const read = (path: string) =>
  JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
const file = read("data/reference/pos.json") as {
  meta: { source: { jmdict: unknown }; count: number };
  pos: Record<string, string>;
};

describe("data/reference/pos.json", () => {
  it("is built from the pinned JMdict file", () => {
    expect(file.meta.source.jmdict).toEqual(JMDICT_SOURCE.jmdict);
    expect(file.meta.count).toBe(Object.keys(file.pos).length);
  });

  it("gives every code its own description", () => {
    expect(() => posCodes(file.pos)).not.toThrow();
  });

  it("has a code for every tag the level snapshots give", () => {
    const codes = posCodes(file.pos);
    const missing = new Set<string>();
    for (const level of JLPT_LEVELS)
      for (const v of read(referenceFile(level)).vocab)
        for (const j of v.jmdict ?? [])
          for (const s of j.senses ?? [])
            for (const p of s.pos ?? []) if (!codes.has(p)) missing.add(p);
    expect([...missing]).toEqual([]);
  });

  it("knows every code the entries store", () => {
    const dir = resolve(ROOT, "data/words");
    const unknown = new Set<string>();
    for (const f of readdirSync(dir))
      for (const e of read(`data/words/${f}`))
        for (const c of e.pos) if (!(c in file.pos)) unknown.add(c);
    expect([...unknown]).toEqual([]);
  });
});

describe("buildPosReference", () => {
  const xml = `<!DOCTYPE JMdict [
<!ENTITY n "noun (common) (futsuumeishi)">
<!ENTITY adv "adverb (fukushi)">
<!ENTITY uk "word usually written using kana alone">
]>
<JMdict><entry><sense><pos>&n;</pos><pos>&adv;</pos><misc>&uk;</misc></sense></entry></JMdict>`;

  it("keeps only the entities used as parts of speech, by code", () => {
    expect(buildPosReference(xml).pos).toEqual({
      adv: "adverb (fukushi)",
      n: "noun (common) (futsuumeishi)",
    });
  });

  it("refuses a code the DOCTYPE does not define", () => {
    expect(() =>
      buildPosReference(`<JMdict><sense><pos>&vx;</pos></sense></JMdict>`),
    ).toThrow("JMdict entity &vx; undefined");
  });
});
