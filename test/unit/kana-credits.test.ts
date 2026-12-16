import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

// A page that shows a source's data credits it, from shared/sources.ts.
describe("the kana guide's credits", () => {
  const page = readFileSync(
    resolve(import.meta.dirname, "../../app/pages/kana/index.vue"),
    "utf8",
  );

  it.each(["kanjivg", "kanjium"])("shows the %s credit line", (id) => {
    expect(page).toContain(`SOURCES.${id}.credit`);
  });
});
