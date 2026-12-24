import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { read, ROOT, walk } from "../helpers/repo";
import { SUFFIXES } from "../../.claude/skills/pipeline/run.mjs";

/**
 * Guards the agent setup (`CLAUDE.md`, `.claude/`, folder `CLAUDE.md` files).
 * The size budgets live here and nowhere else.
 */

const ROOT_BUDGET = 5 * 1024;
const AGENT_BUDGET = 4200;
const FOLDER_LINES = 15;
const MODELS = ["haiku", "sonnet", "opus"];
const OPERATORS = ["ops-merge", "ops-deps"];

const dir = ".claude/agents";
const names = readdirSync(`${ROOT}${dir}`)
  .filter((f) => f.endsWith(".md"))
  .map((f) => f.replace(/\.md$/, ""))
  .sort();

const frontmatter = (text: string): Record<string, string> => {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const out: Record<string, string> = {};
  for (const line of (m?.[1] ?? "").split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
};

describe("agent files", () => {
  const readme = read(".claude/README.md");

  it.each(names)("%s is well formed", (name) => {
    const text = read(`${dir}/${name}.md`);
    const fm = frontmatter(text);
    expect(fm.name).toBe(name);
    expect(fm.description).toMatch(/\.$/);
    expect(fm.description).not.toMatch(/[.!?]\s+[A-Z]/);
    expect(MODELS).toContain(fm.model);
    const tools = (fm.tools ?? "").split(",").map((t) => t.trim());
    if (name.startsWith("check-")) {
      expect(tools).not.toContain("Edit");
      expect(tools).not.toContain("Write");
    }
    expect(text).toContain(".claude/agent-protocol.md");
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(AGENT_BUDGET);
  });

  it.each(names)("%s is in the README roster", (name) => {
    const key = OPERATORS.includes(name) ? name : name.replace(/^[a-z]+-/, "");
    expect(readme).toContain(`\`${key}\``);
  });

  it("every checker has a fixer", () => {
    for (const name of names.filter((n) => n.startsWith("check-"))) {
      expect(names).toContain(name.replace("check-", "fix-"));
    }
    for (const name of names.filter((n) => n.startsWith("fix-"))) {
      expect(names).toContain(name.replace("fix-", "check-"));
    }
  });
});

describe("agent entry points", () => {
  it("keep one ignore list", () => {
    expect(read(".aiignore")).toBe(read(".ignore"));
    expect(existsSync(`${ROOT}.claudeignore`)).toBe(false);
  });

  it("AGENTS.md holds no rules, only pointers", () => {
    const text = read("AGENTS.md");
    expect(text).toContain("`CLAUDE.md`");
    expect(text).toContain(".claude/README.md");
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(1024);
  });
});

describe("agent notes", () => {
  it("keep to their size budgets", () => {
    expect(Buffer.byteLength(read("CLAUDE.md"))).toBeLessThanOrEqual(
      ROOT_BUDGET,
    );
    for (const f of ["data/CLAUDE.md", "shared/CLAUDE.md"]) {
      if (!existsSync(`${ROOT}${f}`)) continue;
      expect(read(f).split("\n").length, f).toBeLessThanOrEqual(FOLDER_LINES);
    }
  });

  it("hold no home path, email or key-like string", () => {
    const files = [
      "CLAUDE.md",
      "data/CLAUDE.md",
      "shared/CLAUDE.md",
      ...walk(".claude", [".md", ".json"]).filter(
        (f) => !f.includes("settings.local"),
      ),
    ].filter((f) => existsSync(`${ROOT}${f}`));
    const bad = [
      /\/home\//,
      /[\w.+-]+@[\w-]+\.[a-z]{2,}/i,
      /\b(?:sk-|ghp_|gho_|github_pat_|xox[bp]-|AKIA)[\w-]{16,}/,
    ];
    for (const f of files) {
      for (const re of bad) {
        // these agents quote `/home/...` as the pattern it hunts
        if (
          /(?:check-docs-security|fix-repo)\.md$/.test(f) &&
          re.source.includes("home")
        )
          continue;
        expect(read(f), `${f} ${re}`).not.toMatch(re);
      }
    }
  });
});

describe("the skills", () => {
  const skills = readdirSync(`${ROOT}.claude/skills`).sort();
  const readme = read(".claude/README.md");

  it.each(skills)("%s is well formed and listed", (name) => {
    const text = read(`.claude/skills/${name}/SKILL.md`);
    const fm = frontmatter(text);
    expect(fm.name).toBe(name);
    expect(fm.description).toBeTruthy();
    expect(readme).toContain(`\`/${name}\``);
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(AGENT_BUDGET);
  });

  it("name only agents that exist", () => {
    for (const skill of skills) {
      const text = read(`.claude/skills/${skill}/SKILL.md`);
      for (const [agent] of text.matchAll(
        /(?<![-\w])(?:check|fix|ops)-[a-z][a-z-]*/g,
      ))
        if (agent !== "check-qa") expect(names, skill).toContain(agent);
    }
  });

  it("the pipeline can run every checker, and no other", () => {
    expect(SUFFIXES.map((s: string) => `check-${s}`).sort()).toEqual(
      names.filter((n) => n.startsWith("check-")),
    );
  });
});
