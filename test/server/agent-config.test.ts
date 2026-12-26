import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { basename } from "node:path";
import { describe, expect, it } from "vitest";
import { DOC_CHAPTERS } from "../../shared/docs";
import { PNPM_BUILTINS, read, ROOT, walk } from "../helpers/repo";
import {
  behind,
  chapter,
  fileMap,
  plain,
  role,
  roles,
  sectionsOf,
} from "../../.claude/look.mjs";
import { refusal } from "../../.claude/guard.mjs";
import { SUFFIXES } from "../../.claude/skills/pipeline/run.mjs";

/**
 * Guards the agent setup (`CLAUDE.md`, `.claude/`, folder `CLAUDE.md` files).
 * The size budgets live here and nowhere else.
 */

const ROOT_BUDGET = 5 * 1024;
const AGENT_BUDGET = 4200;
const FOLDER_LINES = 15;
const MODELS = ["haiku", "sonnet", "opus"];
/** Their descriptions load in every session, so a new job is a role. */
const AGENTS = ["check", "fix", "ops-deps", "ops-merge"];
const ROLE_BUDGET = 7 * 1024;

const dir = ".claude/agents";
const agents = readdirSync(`${ROOT}${dir}`)
  .filter((f) => f.endsWith(".md"))
  .map((f) => f.replace(/\.md$/, ""))
  .sort();
/** What a note may call an agent: an operator, or a type in a role. */
const names = [
  ...agents.filter((a) => a.startsWith("ops-")),
  ...roles().flatMap((r: string) => [`check-${r}`, `fix-${r}`]),
];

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

  it("are the four types, and no role of their own", () => {
    expect(agents).toEqual(AGENTS);
  });

  it.each(agents)("%s is well formed", (name) => {
    const text = read(`${dir}/${name}.md`);
    const fm = frontmatter(text);
    expect(fm.name).toBe(name);
    expect(fm.description).toMatch(/\.$/);
    expect(fm.description).not.toMatch(/[.!?]\s+[A-Z]/);
    expect(MODELS).toContain(fm.model);
    const tools = (fm.tools ?? "").split(",").map((t) => t.trim());
    if (name === "check") {
      expect(tools).not.toContain("Edit");
      expect(tools).not.toContain("Write");
    }
    expect(text).toContain(".claude/agent-protocol.md");
    expect(Buffer.byteLength(text)).toBeLessThanOrEqual(AGENT_BUDGET);
  });

  it.each(roles() as string[])(
    "role %s has a model and notes each way",
    (r) => {
      for (const kind of ["check", "fix"]) {
        const { model, notes } = role(r, kind);
        expect(MODELS).toContain(model);
        expect(notes.length, kind).toBeGreaterThan(80);
      }
      const text = read(`.claude/roles/${r}.md`);
      expect(text.match(/^## .*/gm)).toEqual(["## Check", "## Fix"]);
      expect(Buffer.byteLength(text)).toBeLessThanOrEqual(ROLE_BUDGET);
      expect(readme).toContain(`\`${r}\``);
    },
  );

  it("a role that does not exist is answered with those that do", () => {
    expect(() => role("nope", "check")).toThrow(/viewport/);
    expect(() => role("ux", "")).toThrow(/check.*fix/);
    expect(role("check-ux", "check")).toEqual(role("ux", "check"));
  });
});

describe("the guard", () => {
  const on = (branch: string) => (tool_name: string, tool_input: object) =>
    refusal({ tool_name, tool_input }, () => branch);
  const topic = on("topic");
  const main = on("main");
  const bash = (command: string) => topic("Bash", { command });

  it("keeps generated data and main from being edited", () => {
    const at = (path: string) => ({ file_path: `${ROOT}${path}` });
    expect(topic("Edit", at("data/words/2015-04.json"))).toMatch(/Rule 7/);
    expect(topic("Write", at("data/reference/x.json"))).toMatch(/Rule 7/);
    expect(topic("Edit", at("data/word-plan/x.json"))).toBeUndefined();
    expect(main("Edit", at("README.md"))).toMatch(/Rule 1/);
    expect(main("Write", { file_path: "/tmp/x.txt" })).toBeUndefined();
  });

  it("keeps to pnpm, and to a branch", () => {
    for (const c of ["npm i", "cd x && npx vitest", "CI=1 yarn"])
      expect(bash(c), c).toMatch(/Rule 2/);
    for (const c of ["pnpm i", "rg npm README.md", "cat <<'E'\nnpm i\nE"])
      expect(bash(c), c).toBeUndefined();
    expect(bash("git push origin main")).toMatch(/Rule 1/);
    expect(bash("git push -u origin topic")).toBeUndefined();
    expect(bash("git commit -m x")).toBeUndefined();
    expect(main("Bash", { command: "git commit -m x" })).toMatch(/Rule 1/);
  });

  it("is wired up", () => {
    expect(read(".claude/settings.json")).toContain(".claude/guard.mjs");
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
          /roles\/(?:docs-security|repo)\.md$/.test(f) &&
          re.source.includes("home")
        )
          continue;
        expect(read(f), `${f} ${re}`).not.toMatch(re);
      }
    }
  });
});

/**
 * What the notes name must be there: an agent acts on a wrong path, command or
 * section as if it were true.
 */
describe("what the agent notes name", () => {
  const notes = [
    "CLAUDE.md",
    "AGENTS.md",
    "data/CLAUDE.md",
    "shared/CLAUDE.md",
    ...walk(".claude", [".md"]).filter((f) => !f.includes("worktrees")),
  ];
  const spans = (f: string): string[] =>
    [...read(f).matchAll(/`([^`\n]+)`/g)].map((m) => m[1]!);
  const tracked = new Set(
    execFileSync("git", ["ls-files", "-co", "--exclude-standard"], {
      cwd: ROOT,
      encoding: "utf8",
    })
      .split("\n")
      .map((path) => basename(path)),
  );
  const scripts = Object.keys(JSON.parse(read("package.json")).scripts);

  it.each(notes)("%s: every path exists", (f) => {
    const top =
      /^(?:app|server|shared|data|scripts|test|e2e|public|types|supabase|\.claude|\.github)\/[\w./[\]-]*$/;
    // Made on one machine, never committed.
    const local = /^\.claude\/settings\.local\.json$/;
    // `data/`-relative and glob names are prose; a rooted path is a claim.
    const gone = spans(f).filter(
      (s) => top.test(s) && !local.test(s) && !existsSync(`${ROOT}${s}`),
    );
    expect(gone).toEqual([]);
  });

  it.each(notes)("%s: every file named alone exists somewhere", (f) => {
    // Written by a run, or on one machine: never in the repo.
    const made = ["report.md", "settings.local.json", ".mcp.json"];
    const gone = spans(f).filter(
      (s) =>
        /^\.?[\w-][\w.-]*\.(?:ts|mjs|json|md|ya?ml|vue)$/.test(s) &&
        !made.includes(s) &&
        !tracked.has(s),
    );
    expect(gone).toEqual([]);
  });

  it.each(notes)("%s: every agent exists", (f) => {
    const agents = spans(f).filter((s) =>
      /^(?:check|fix|ops)-[a-z-]+$/.test(s),
    );
    expect(agents.filter((a) => !/-$/.test(a) && !names.includes(a))).toEqual(
      [],
    );
  });

  it.each(notes)("%s: every pnpm script exists", (f) => {
    const named = [...read(f).matchAll(/(?<=`|&& )pnpm ([a-z][\w:-]*)(\*)?/g)];
    const unknown = named
      .filter(([, name, star]) =>
        star
          ? !scripts.some((s) => s.startsWith(name!))
          : !PNPM_BUILTINS.has(name!) && !scripts.includes(name!),
      )
      .map((m) => m[0]);
    expect(unknown).toEqual([]);
  });

  it.each(notes)("%s: every tool run with pnpm exec is installed", (f) => {
    const tools = [...read(f).matchAll(/pnpm exec ([a-z][\w-]*)/g)];
    const gone = tools
      .map((m) => m[1])
      .filter((tool) => !existsSync(`${ROOT}node_modules/.bin/${tool}`));
    expect(gone).toEqual([]);
  });

  it("every docs section exists", () => {
    const slugs = new Set(DOC_CHAPTERS.map((c) => c.slug));
    let checked = 0;
    for (const f of notes) {
      for (const span of spans(f)) {
        const [first, ...rest] = span
          .replace(/^(?:node \.claude\/look\.mjs )?docs /, "")
          .split(" ");
        const isDocs = span.startsWith("docs ") || slugs.has(first!);
        if (!isDocs || /[<[]/.test(span)) continue;
        const wanted = rest.length ? rest : ["all"];
        expect(() => sectionsOf(first, wanted), `${f}: ${span}`).not.toThrow();
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("a section named without its chapter is one of the chapter before it", () => {
    const slugs = new Set(DOC_CHAPTERS.map((c) => c.slug));
    const list = read("CLAUDE.md").split("## Where to read what")[1]!;
    let checked = 0;
    for (const line of list.split("\n").filter((l) => l.startsWith("- "))) {
      let slug = "";
      for (const [, span] of line.matchAll(/`([\w -]+)`/g)) {
        const [first, ...rest] = span!.split(" ");
        if (rest.length) slug = first!;
        else if (first !== "docs" && slugs.has(first!)) continue;
        else {
          expect(() => sectionsOf(slug, [first!]), line).not.toThrow();
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(3);
  });
});

describe("look.mjs", () => {
  const source = `<template>
  <DocsBook slug="x">
    <template #lede>Why &lt;it&gt; is.</template>
    <h2 id="one">First <code>a</code></h2>
    <p id="deep">Run <code>b</code
      >, then stop.</p>
    <p>See <NuxtLink to="/docs/api#rate-limit">API</NuxtLink>,
      {{ LIMIT }} of them.</p>
    <h3>Under it</h3>
    <ul><li v-for="r in rows" :key="r.id">{{ r.id }}</li></ul>
    <h2>Second &amp; last</h2>
    <p>The word other is prose.</p>
  </DocsBook>
</template>

<script setup lang="ts">
import { LIMIT } from "~~/shared/limits";
import Foo from "../Foo.vue";

const ids = ["a"];
const [rows] = [ids.map((id) => ({ id }))];
const other = 1;
</script>
`;

  it("splits a chapter at its headings, an h2 with its h3s", () => {
    const { lede, sections } = chapter(source);
    expect(lede).toBe("Why <it> is.");
    expect(sections.map((s: { id: string }) => s.id)).toEqual([
      "one",
      "under-it",
      "second-last",
    ]);
    expect(sections[0].markup).toContain("v-for");
    expect(sections[0].markup).not.toContain("prose");
  });

  it("prints with a section only the declarations it reads", () => {
    const { script, sections } = chapter(source);
    const code = behind(script, sections[0].markup);
    expect(code).toContain("shared/limits");
    expect(code).toContain("const [rows]");
    expect(plain(sections[0].markup)).toContain("Run `b`, then stop.");
    expect(code).toContain("const ids");
    expect(code).not.toContain("const other");
    expect(behind(script, sections[2].markup)).toBe("");
  });

  it("keeps a chapter's links, code and expressions", () => {
    const text = sectionsOf("api", ["all"]);
    expect(text).toContain("shared/endpoints");
    expect(text).not.toMatch(/<\/\w+>/);
  });

  it("answers a wrong name with the right ones", () => {
    expect(() => sectionsOf("nope", ["all"])).toThrow(/architecture/);
    expect(() => sectionsOf("api", ["nope"])).toThrow(/rate-limit/);
  });

  it("lists every export of a file with its line", () => {
    const map = fileMap("shared/limits.ts", read("shared/limits.ts"));
    const lines = read("shared/limits.ts").split("\n");
    const names = lines.flatMap((l, i) => {
      const name = /^export (?:const|function) (\w+)/.exec(l)?.[1];
      return name ? [`${name}:${i + 1}`] : [];
    });
    expect(names.length).toBeGreaterThan(3);
    for (const name of names) expect(map).toContain(name);
    expect(fileMap("x.mjs", "export {\n  one,\n  two,\n};\n")).toMatch(
      /one:1, two:1$/,
    );
  });

  it("outlines a stylesheet by the comments that open its parts", () => {
    const map = fileMap("a.css", "a {}\n/* ── Cards ── */\n.b {}\n");
    expect(map).toContain("a.css (4 lines)\n  2 Cards");
  });

  it("says which export is the default", () => {
    expect(fileMap("a.ts", "export default defineX((e) => e);\n")).toMatch(
      /default defineX:1$/,
    );
    expect(fileMap("a.ts", "export default {\n};\n")).toMatch(/default:1$/);
  });

  it("tells a component's parts from the types of its script", () => {
    const map = fileMap(
      "x.vue",
      `<template><Foo /></template>\n<script>\ninterface Bar {}\nconst a = ref<Baz>();\n</script>`,
    );
    expect(map).toContain("<Foo:1, Bar:3, a:4");
    expect(map).not.toContain("Baz");
  });

  it("opens every link between the chapters", () => {
    for (const { slug } of DOC_CHAPTERS)
      for (const [, to, id] of read(`app/pages/docs/${slug}.vue`).matchAll(
        /"\/docs\/([\w-]+)#([\w-]+)"/g,
      ))
        expect(() => sectionsOf(to, [id]), `${slug}: ${to}`).not.toThrow();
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
    expect([...SUFFIXES].sort()).toEqual(roles());
  });
});
