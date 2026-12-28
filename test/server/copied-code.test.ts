import { describe, expect, it } from "vitest";
import { read, walk } from "../helpers/repo";

/**
 * One implementation (the Architecture chapter): no block of code is written
 * twice. `single-source` names the facts it guards one by one; this finds a
 * copy nobody thought to name. Fix one by moving the block to a component, a
 * composable, `scripts/lib/` or the `shared/` module that owns it.
 */

/** Lines in a row that make a copy. Fewer finds markup that is only alike. */
const COPY_LINES = 8;

/** A block comment opens a line: a `/*` inside a string or markup is not one. */
const COMMENT = /^[ \t]*\{?\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/gm;

interface Line {
  text: string;
  at: number;
}

/** The lines that say something: no comment, import, bracket or bare name
 *  (what a composable returns, its caller must name again). */
const telling = (source: string): Line[] =>
  source
    .replace(COMMENT, (m) => m.replace(/[^\n]/g, ""))
    .split("\n")
    .map((line, i) => ({ text: line.trim(), at: i + 1 }))
    .filter(
      ({ text }) =>
        /\w/.test(text) &&
        !/^(?:\/\/|import |\} from )/.test(text) &&
        !/^[\w.$"]+,?$/.test(text),
    );

/** Each block found twice, as "file:line = file:line", once per pair of files. */
function copies(files: [name: string, source: string][]): string[] {
  const seen = new Map<string, { name: string; at: number; index: number }>();
  const found = new Map<string, string>();
  for (const [name, source] of files) {
    const lines = telling(source);
    for (let i = 0; i + COPY_LINES <= lines.length; i++) {
      const block = lines
        .slice(i, i + COPY_LINES)
        .map((l) => l.text)
        .join("\n");
      const first = seen.get(block);
      if (!first) seen.set(block, { name, at: lines[i]!.at, index: i });
      // A run of like lines overlaps itself; that is not a copy.
      else if (first.name !== name || i - first.index >= COPY_LINES) {
        const pair = `${first.name} ${name}`;
        if (!found.has(pair))
          found.set(
            pair,
            `${first.name}:${first.at} = ${name}:${lines[i]!.at}`,
          );
      }
    }
  }
  return [...found.values()];
}

describe("no block of code is written twice", () => {
  const block = Array.from({ length: COPY_LINES }, (_, i) => `run(${i});`);

  it("would catch a copy, whatever its indent and comments", () => {
    const copy = block.map((l) => `    ${l}`);
    copy.splice(3, 0, "    // a note of its own");
    expect(
      copies([
        ["a.ts", ["const a = 1;", ...block].join("\n")],
        ["b.ts", copy.join("\n")],
      ]),
    ).toEqual(["a.ts:2 = b.ts:1"]);
    expect(copies([["a.ts", [...block, ...block].join("\n")]])).toHaveLength(1);
  });

  it("reads on past a comment opener inside a string", () => {
    const glob = ['const glob = "a/*.json";', ...block, "/** the end */"];
    expect(
      copies([
        ["a.ts", glob.join("\n")],
        ["b.ts", block.join("\n")],
      ]),
    ).toEqual(["a.ts:2 = b.ts:1"]);
  });

  it("lets a shorter likeness and a list of names be", () => {
    const short = block.slice(1).join("\n");
    const names = block.map((_, i) => `name${i},`).join("\n");
    for (const text of [short, names])
      expect(
        copies([
          ["a.ts", text],
          ["b.ts", text],
        ]),
      ).toEqual([]);
  });

  it("holds in the app, the server, the scripts and the tooling", () => {
    const files = ["app", "server", "shared", "scripts", ".claude"]
      .flatMap((dir) => walk(dir, [".vue", ".ts", ".mjs"]))
      // An agent's worktree is a whole copy of the repo.
      .filter((f) => !f.startsWith(".claude/worktrees/"));
    expect(files.length).toBeGreaterThan(100);
    expect(copies(files.map((f) => [f, read(f)]))).toEqual([]);
  });
});
