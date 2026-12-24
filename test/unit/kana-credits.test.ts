import { readFileSync, readdirSync } from "node:fs";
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

describe("the pitch accents' credit", () => {
  const read = (path: string) =>
    readFileSync(resolve(import.meta.dirname, "../../app", path), "utf8");

  it("is the shared line", () => {
    expect(read("components/PitchCredit.vue")).toContain(
      "SOURCES.kanjium.credit",
    );
  });

  // Whatever draws an accent imports one of these from utils/pitch.
  const drawing = ["components", "pages"].flatMap((dir) =>
    readdirSync(resolve(import.meta.dirname, "../../app", dir), {
      recursive: true,
      encoding: "utf8",
    })
      .filter((file) => file.endsWith(".vue"))
      .map((file) => `${dir}/${file}`)
      .filter((path) => /<PitchDiagram|\bmarkFall\(/.test(read(path))),
  );

  it("finds the pages that draw one", () => {
    expect(drawing).toContain("components/WordEntryView.vue");
    expect(drawing).toContain("pages/patterns.vue");
  });

  it.each(drawing)("stands in %s", (path) => {
    expect(read(path)).toMatch(/<PitchCredit|SOURCES\.kanjium\.credit/);
  });
});

describe("the JLPT levels' credit", () => {
  // Every page sits in the shell, so its footer credits the lists for all.
  it("stands in the footer of every page", () => {
    const read = (path: string) =>
      readFileSync(resolve(import.meta.dirname, "../../app", path), "utf8");
    expect(read("components/AppFooter.vue")).toContain(
      'SOURCES["jlpt-word-list"]',
    );
    expect(read("components/AppShell.vue")).toContain("<AppFooter");
  });
});
