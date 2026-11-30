import { describe, it, expect } from "vitest";
import { WORD_ENTRIES } from "~~/shared/words";
import {
  furiganaText,
  restoredEntry,
  type StoredEntry,
} from "~~/shared/stored-words";
import posReference from "~~/data/reference/pos.json";

/**
 * Every field of an entry except its headline is derived from sources by
 * scripts/lib/word-entry.mjs. This test re-runs that derivation from
 * data/word-plan/*.json and the committed snapshots and requires the committed
 * data/words/*.json to match exactly — so a derived field can't be edited by
 * hand, and a changed source (a re-pinned Wiktionary page, a new reference
 * build) shows up here instead of silently leaving old content behind.
 * Fix a failure by running `pnpm data:words` and reviewing the diff.
 */
describe("generated word entries", () => {
  it("can be built from the plan and sources for every planned day", async () => {
    const { generateAll } = await import(
      // @ts-expect-error — plain .mjs module without type declarations
      "../../scripts/generate-word-entries.mjs"
    );
    const { months, failures } = generateAll();
    expect(failures, "entries the generator could not build").toEqual([]);

    // The generator stores an example without its `ja` where the furigana gives
    // it; the app reads it back, so both sides are compared as the app sees them.
    const generated = (Object.values(months) as StoredEntry[][])
      .flat()
      .map((e) => restoredEntry(e, posReference.pos));
    expect(generated.length).toBe(WORD_ENTRIES.length);

    const stale = generated
      .filter(
        (g: any, i) =>
          JSON.stringify(g) !==
          JSON.stringify(
            WORD_ENTRIES.find((e) => e.date === g.date) ?? WORD_ENTRIES[i],
          ),
      )
      .map((g: any) => `${g.date} ${g.term}`);
    expect(
      stale,
      "committed entries that differ — run pnpm data:words",
    ).toEqual([]);
  });

  it("stores an example's ja only where its furigana does not give it, and form only where it is not the term", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const dir = join(import.meta.dirname, "../../data/words");
    for (const f of readdirSync(dir)) {
      for (const e of JSON.parse(readFileSync(join(dir, f), "utf8"))) {
        for (const ex of e.examples ?? []) {
          const where = `${f} ${e.date} example ${ex.id}`;
          if ("ja" in ex) {
            // Kept: the furigana (if any) does not spell this sentence.
            expect(
              ex.furigana === undefined || furiganaText(ex.furigana) !== ex.ja,
              where,
            ).toBe(true);
          } else {
            // Left out: the furigana is what restores it.
            expect(ex.furigana, where).toBeDefined();
          }
          // `form` is stored only where it is not the term, which restores it.
          if ("form" in ex) expect(ex.form, where).not.toBe(e.term);
        }
      }
    }
  });

  it("has only a date, a word, a reading where needed and a headline in the plan", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const dir = join(import.meta.dirname, "../../data/word-plan");
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
      for (const p of JSON.parse(readFileSync(join(dir, f), "utf8"))) {
        // `kana` only names the reading when a spelling has several pool words.
        expect(
          Object.keys(p)
            .filter((k) => !["kana", "headline"].includes(k))
            .sort(),
          `${f} ${p.date}`,
        ).toEqual(["date", "term"]);
        // A word with no hook has no headline at all, never an empty one.
        if ("headline" in p)
          expect(p.headline.length, `${p.date} headline`).toBeGreaterThan(10);
      }
    }
  });

  it("writes every month in the layout the generator writes", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { monthText } = await import(
      // @ts-expect-error — plain .mjs module without type declarations
      "../../scripts/generate-word-entries.mjs"
    );
    const dir = join(import.meta.dirname, "../../data/words");
    for (const f of readdirSync(dir)) {
      const text = readFileSync(join(dir, f), "utf8");
      expect(text, f).toBe(monthText(JSON.parse(text)));
    }
  });

  it("writes an empty month as an empty JSON array", async () => {
    const { monthText } = await import(
      // @ts-expect-error — plain .mjs module without type declarations
      "../../scripts/generate-word-entries.mjs"
    );
    expect(monthText([])).toBe("[]\n");
    expect(JSON.parse(monthText([]))).toEqual([]);
  });
});
