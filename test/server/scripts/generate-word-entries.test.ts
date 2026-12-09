import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

const ROOT = join(import.meta.dirname, "../../..");

describe("generate-word-entries --keep-going", () => {
  it("does not write a month with a day that failed to build", async () => {
    // @ts-expect-error — plain .mjs module without type declarations
    const { generateAll } =
      await import("../../../scripts/generate-word-entries.mjs");
    const root = mkdtempSync(join(tmpdir(), "gen-"));
    mkdirSync(join(root, "data"));
    for (const d of ["reference", "words"])
      symlinkSync(join(ROOT, "data", d), join(root, "data", d));
    for (const d of ["scripts", "shared", "node_modules"])
      symlinkSync(join(ROOT, d), join(root, d));
    mkdirSync(join(root, "data/word-plan"));
    const good = JSON.parse(
      (await import("node:fs")).readFileSync(
        join(ROOT, "data/word-plan/2005-05.json"),
        "utf8",
      ),
    ).slice(0, 2);
    writeFileSync(
      join(root, "data/word-plan/2005-05.json"),
      JSON.stringify([
        ...good,
        { date: "2005-05-31", term: "ぜったいにないことば", headline: "x" },
      ]),
    );
    const { months, failures, failedMonths } = generateAll(root);
    expect(failures.length).toBe(1);
    expect(failedMonths).toEqual(["2005-05.json"]);
    expect(months["2005-05.json"]).toHaveLength(2);
  });
});
