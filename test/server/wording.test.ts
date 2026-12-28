import { describe, expect, it } from "vitest";
import {
  allHardText,
  copyFiles,
  copyOf,
  countWords,
  hardText,
  knownText,
  sentencesOf,
  surfaceOf,
  tell,
} from "../../scripts/lib/wording.mjs";
import { HARD_TERMS, PLAIN_WORDS, SENTENCE_WORDS } from "../../shared/wording";

/**
 * The text a reader meets is easy to read (the Development chapter, Wording).
 * The rules are in `shared/wording.ts`. Hard text from before this check is
 * listed in `wording-known.json`, which may only get shorter.
 */

const page = (template: string, script = "") =>
  `<template>${template}</template>\n<script setup lang="ts">\n${script}\n</script>\n`;
const texts = (source: string, path = "app/x.vue") =>
  copyOf(path, source).map((t: { text: string }) => t.text);
const whys = (source: string, path = "app/x.vue") =>
  hardText(path, source).map((f: { why: string }) => f.why);
const words = (n: number) => `${Array(n).fill("word").join(" ")}.`;

describe("the text the check reads", () => {
  it("is a block with its inline parts joined and its values marked", () => {
    expect(
      texts(
        page(
          `<div class="a b c"><p>Open <NuxtLink to="/x">the\n word</NuxtLink>, {{ n }} left.</p><p>Run <code>ls</code> now</p></div>`,
        ),
      ),
    ).toEqual(["Open the word, … left.", "Run … now"]);
  });

  it("holds labels, computed text and the strings of the script", () => {
    const found = texts(
      page(
        `<img alt="A red charm" :title="on ? 'Turn the music off' : 'Turn the music on'" :class="'flex items-center gap-2'" />`,
        "const a = `You have ${n} words left`;\nconst b = 'The first half ' + 'and the second';\nconst c = 'text-sm text-stone-600 dark:text-stone-400';",
      ),
    );
    expect(found).toEqual([
      "A red charm",
      "Turn the music off",
      "Turn the music on",
      "You have … words left",
      "The first half and the second",
    ]);
  });

  it("names the line a text starts on", () => {
    const source = page(
      "\n<p>\n  First one here.\n</p>",
      "const a = 'Second one here';",
    );
    expect(copyOf("app/x.vue", source)).toEqual([
      { text: "First one here.", line: 3 },
      { text: "Second one here", line: 6 },
    ]);
  });

  it("is a Markdown page's prose, without its code and links", () => {
    expect(
      texts(
        "# Title\n\nRead [the docs](https://x.y)\nwith `pnpm dev`.\n\n```sh\nrun this thing\n```\n\n- An item\n",
        "README.md",
      ),
    ).toEqual(["Title", "Read the docs with ….", "An item"]);
  });

  it("splits into sentences", () => {
    expect(
      sentencesOf("One is here. Two (e.g. this) is. “Three” too."),
    ).toEqual(["One is here.", "Two (e.g. this) is.", "“Three” too."]);
    expect(countWords("The app's 3 well-known words, … in all.")).toBe(8);
  });

  it("covers the app, the server, the shared copy and the README", () => {
    const files = copyFiles();
    for (const file of [
      "README.md",
      "app/pages/index.vue",
      "app/pages/docs/api.vue",
      "server/api/review.post.ts",
      "shared/word-labels.ts",
    ])
      expect(files).toContain(file);
  });
});

describe("what counts as hard to read", () => {
  it("is a sentence longer than its reader's limit", () => {
    const paths = {
      app: "app/pages/index.vue",
      guide: "app/pages/docs/learning.vue",
      manual: "app/pages/docs/api.vue",
    } as const;
    for (const [surface, path] of Object.entries(paths)) {
      const most = SENTENCE_WORDS[surface as keyof typeof SENTENCE_WORDS];
      expect(surfaceOf(path)).toBe(surface);
      expect(whys(page(`<p>${words(most)}</p>`), path)).toEqual([]);
      expect(whys(page(`<p>${words(most + 1)}</p>`), path)).toHaveLength(1);
    }
  });

  it.each(PLAIN_WORDS)("is “$shown”, which has a plainer word", ({ shown }) => {
    for (const one of shown.split(", "))
      expect(whys(page(`<p>It is ${one} here.</p>`))).toHaveLength(1);
  });

  it.each(HARD_TERMS)("is “$term” with no explanation", ({ term }) => {
    expect(whys(page(`<p>Look at the ${term} first.</p>`))).toHaveLength(1);
    for (const fine of [
      `The ${term} (what it is) comes first.`,
      `The plain name (${term}) comes first.`,
      `A dot shows the ${term}: what it is.`,
    ])
      expect(whys(page(`<p>${fine}</p><p>The ${term} again.</p>`))).toEqual([]);
  });

  it("is not a word that only holds one", () => {
    expect(whys(page("<p>The trivial aviary is registered.</p>"))).toEqual([]);
  });
});

describe("the app's own text", () => {
  const found = allHardText();
  const known: Record<string, string[]> = knownText();

  it("holds no new text that is hard to read", () => {
    // Reword it. Never add it to the list.
    expect(
      found.filter((f) => !known[f.path]?.includes(f.id)).map(tell),
    ).toEqual([]);
  });

  it("lists no old text that is gone or was reworded", () => {
    // `pnpm wording --prune` takes these off.
    const now = new Set(found.map((f) => `${f.path} ${f.id}`));
    expect(
      Object.entries(known).flatMap(([file, ids]) =>
        ids.map((id) => `${file} ${id}`).filter((key) => !now.has(key)),
      ),
    ).toEqual([]);
  });
});
