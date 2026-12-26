import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "../helpers/repo";

/**
 * Public text must not name the private tooling around the project: review
 * agents, skills, slash commands, the agent notes, local paths, contact
 * addresses or key-like strings. This is the one list of forbidden patterns;
 * add a pattern here, not in another test.
 */

const PATTERNS: {
  name: string;
  re: RegExp;
  exempt?: string[];
}[] = [
  {
    name: "tooling name",
    re: /\b(?:check|fix|ops)-(?!qa\b)[a-z]{2,}/i,
    exempt: ["app/data/icons.ts"],
  },
  {
    name: "hosting vendor",
    re: /\bvercel\b/i,
    // the host announces itself with a variable of its own
    exempt: ["shared/host.ts"],
  },
  // NipponDaily is a personal JLPT study app: its text is about learning, not
  // about where the app runs, who runs it or who may open it.
  {
    name: "deployment talk",
    re: /\b(?:re)?deploy(?:s|ed|ing|ments?)?\b|\bhosting\b|\bself-?host(?:s|ed|ing)?\b|\bserverless\s+(?:host|platform)|\bcloudflare\b|\bfree\s+(?:plan|tier|allowance)\b/i,
    exempt: ["shared/host.ts"],
  },
  {
    name: "talk of who runs or opens the app",
    re: /\b(?:runs?|running)\s+(?:a|your|its|their)\s+(?:own\s+)?copy\b|\b(?:your\s+own|this)\s+copy\b|\bcopy\s+of\s+your\s+own\b|\bcopy\s+you\s+run\b|\bthe\s+owner\b|\bvisitors?\b|\bone\s+person's\b|\bservice\s+to\s+join\b|\banyone\s+else\b/i,
    exempt: ["shared/host.ts"],
  },
  { name: "subagent", re: /sub[- ]?agents?\b/i },
  {
    name: "slash command",
    re: new RegExp(
      `(?:^|[\\s\`"'(])/(?:${["commit", ...readdirSync(`${ROOT}.claude/skills`)].join("|")})\\b`,
      "i",
    ),
  },
  { name: "agent notes", re: /claude\.md/i },
  { name: "agent folder", re: /\.claude\b/i },
  {
    name: "vendor or model name",
    re: /\b(?:claude|anthropic|copilot|chatgpt|openai|gemini|LLM|MCP)\b/i,
    // robots.txt user agents are product behaviour
    exempt: ["shared/sitemap.ts"],
  },
  { name: "home path", re: /(?:\/home\/|\/Users\/|[A-Z]:\\Users\\)[\w.-]+/ },
  { name: "email address", re: /[\w.+-]+@[\w-]+\.[a-z]{2,}/i },
  {
    name: "key-like string",
    re: /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[\w-]{10,}|sb_secret_\w{8,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
  { name: "database address", re: /\b[a-z0-9]{20}\.supabase\.co\b/i },
];

const ROOTS = [
  "app",
  "shared",
  "README.md",
  "package.json",
  "public",
  ".github",
  ".env.example",
];
const TEXT = new Set([
  ".vue",
  ".ts",
  ".mjs",
  ".js",
  ".json",
  ".md",
  ".yml",
  ".yaml",
  ".css",
  ".html",
  ".txt",
  ".svg",
  ".webmanifest",
  ".example",
]);
const SKIP_DIRS = new Set(["node_modules", ".nuxt", ".output"]);
// generated data, skipped by full relative path
const SKIP_PATHS = new Set(["data/words", "data/reference", "public/audio"]);

function files(path: string): string[] {
  const abs = join(ROOT, path);
  let stat;
  try {
    stat = statSync(abs);
  } catch {
    return [];
  }
  if (stat.isFile()) return TEXT.has(extname(abs)) ? [abs] : [];
  return readdirSync(abs).flatMap((name) =>
    SKIP_DIRS.has(name) || SKIP_PATHS.has(join(path, name))
      ? []
      : files(join(path, name)),
  );
}

describe("public text stays free of private tooling", () => {
  const found = ROOTS.flatMap(files);

  it("scans files", () => {
    expect(found.length).toBeGreaterThan(20);
  });

  it("gives every variable of .env.example no value", () => {
    const set = readFileSync(join(ROOT, ".env.example"), "utf8")
      .split("\n")
      .filter((line) => /^\s*[^#\s]/.test(line) && !/^\w+=""$/.test(line));
    expect(set).toEqual([]);
  });

  it.each(PATTERNS)("has no $name", ({ re, exempt }) => {
    const hits: string[] = [];
    for (const file of found) {
      const rel = relative(ROOT, file);
      if (exempt?.includes(rel)) continue;
      const text = readFileSync(file, "utf8");
      const g = new RegExp(re.source, re.flags.replace("g", "") + "g");
      for (const m of text.matchAll(g)) {
        const line = text.slice(0, m.index).split("\n").length;
        hits.push(`${rel}:${line} ${m[0].trim()}`);
      }
    }
    expect(hits).toEqual([]);
  });
});
