import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, read } from "../helpers/repo";

/** The files other files name: icons in the manifests, GIFs in the README. */

describe.each(["light", "dark"])("public/%s/site.webmanifest", (mode) => {
  const manifest = JSON.parse(read(`public/${mode}/site.webmanifest`));

  it("names the app and icons that exist", () => {
    expect(manifest.name).toBe("NipponDaily");
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const { src } of manifest.icons)
      expect(existsSync(join(ROOT, "public", src)), src).toBe(true);
  });
});

describe("the README's GIFs", () => {
  const files = readdirSync(join(ROOT, ".github/gifs")).sort();
  const recorder = read("scripts/record-showcase.mjs");

  it("are the files in .github/gifs, one of each", () => {
    const shown = [
      ...read("README.md").matchAll(/\.\/\.github\/gifs\/([\w-]+\.gif)/g),
    ].map((m) => m[1]);
    expect(shown.sort()).toEqual(files);
  });

  it("each have a clip in the recorder", () => {
    const clips = [
      ...recorder
        .slice(recorder.indexOf("const clips"))
        .split("\n};")[0]!
        .matchAll(/^ {2}"?([\w-]+)"?: /gm),
    ].map((m) => `${m[1]}.gif`);
    expect(clips.filter((c) => c !== "showcase.gif").sort()).toEqual(files);
  });

  it("stay light enough for a README", () => {
    for (const file of files)
      expect(
        statSync(join(ROOT, ".github/gifs", file)).size,
        file,
      ).toBeLessThan(1_500_000);
  });
});
