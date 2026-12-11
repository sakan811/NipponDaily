import { describe, expect, it } from "vitest";
import { read, walk } from "../helpers/repo";

describe("links that open a new tab", () => {
  it("every one says noopener noreferrer", () => {
    const bad: string[] = [];
    for (const file of walk("app", [".vue", ".ts"])) {
      const text = read(file);
      for (const tag of text.match(/<a\b[^>]*>/g) ?? []) {
        if (!/target="_blank"/.test(tag)) continue;
        const rel = /\brel="([^"]*)"/.exec(tag)?.[1] ?? "";
        if (!/\bnoopener\b/.test(rel) || !/\bnoreferrer\b/.test(rel))
          bad.push(file);
      }
    }
    expect(bad).toEqual([]);
  });
});
