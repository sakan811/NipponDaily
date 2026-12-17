import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import {
  BGM_LEVEL_PROPERTY,
  BGM_LIVE_ATTRIBUTE,
  BGM_ROOT_ATTRIBUTE,
} from "~~/shared/audio";

// The scene answers the music through one attribute on <html>; the stylesheet
// cannot import the constant, so this holds the two to each other.
describe("the scene's answer to the music", () => {
  const css = readFileSync(
    resolve(import.meta.dirname, "../../app/assets/css/tailwind.css"),
    "utf8",
  );

  it("styles the attribute useBgm sets", () => {
    expect(css).toContain(`[${BGM_ROOT_ATTRIBUTE}="on"] .seasonal-effects`);
  });

  it("follows the level useBgm writes, and has a fallback without it", () => {
    expect(css).toContain(`var(${BGM_LEVEL_PROPERTY}`);
    expect(css).toContain(`[${BGM_LIVE_ATTRIBUTE}]`);
    expect(css).toContain(`:not([${BGM_LIVE_ATTRIBUTE}])`);
  });

  it("is switched off with the rest of the scene for reduced motion", () => {
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\) \{\s*\.seasonal-effects \{\s*display: none;/,
    );
  });
});
