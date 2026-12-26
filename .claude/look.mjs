#!/usr/bin/env node
/**
 * Reads one part of the repo instead of whole files.
 *
 *   look.mjs docs                      every chapter and its sections
 *   look.mjs docs <slug>               one chapter: its lede and sections
 *   look.mjs docs <slug> <section>...  those sections as text (`all`: the lot)
 *   look.mjs map <path>...             each file's purpose and exports, by line
 *   look.mjs role <role> check|fix     what an agent in that role must know
 *
 * A section is printed from its source, so it cannot be out of date. What a
 * page computes stays an expression: `{{ X }}` is a value to look up in the
 * module printed under the text, never one to guess.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../scripts/lib/cli.mjs";

const DOCS = "app/pages/docs";
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const tracked = (...paths) =>
  execFileSync(
    "git",
    ["ls-files", "-z", "-co", "--exclude-standard", "--", ...paths],
    { cwd: ROOT, encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean);
const kb = (text) => `${(Buffer.byteLength(text) / 1024).toFixed(1)}K`;

const ENTITIES = { lt: "<", gt: ">", amp: "&", quot: '"', nbsp: " " };

/** Vue markup as the text a reader needs: links, code and loops keep a mark. */
export function plain(markup) {
  // Kept text is swapped for a private-use mark while the tags go.
  const kept = [];
  const keep = (text) => `\uE000${kept.push(text) - 1}\uE000`;
  const text = markup
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/g, (_, body) =>
      keep(`\n${body.replace(/<[^>]+>/g, "")}\n`),
    )
    .replace(/\{\{[\s\S]*?\}\}/g, (m) => keep(m.replace(/\s+/g, " ")))
    .replace(/<(\w+)((?:"[^"]*"|[^">])*)>/g, (_, tag, attrs) => {
      const attr = (name) =>
        new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)?.[1];
      const marks = ["v-for", "v-if", "v-else-if"]
        .filter((name) => attr(name))
        .map((name) => `[${name.slice(2)} ${attr(name).replace(/\s+/g, " ")}]`)
        .join("");
      const to = /^\/docs\/(.+)/.exec(attr("to") ?? "")?.[1];
      // A component that writes its own text: its props are all there is to see.
      const own = /^[A-Z]/.test(tag) && /\/\s*$/.test(attrs);
      const lead =
        { li: "\n- ", tr: "\n| ", h2: "\n\n## ", h3: "\n\n### " }[tag] ??
        (/^(p|ul|ol|div|table|aside|dl|dt|dd|section)$/.test(tag) ? "\n" : "");
      return (
        lead +
        (marks || own || to
          ? keep(
              marks +
                (own ? `<${tag} ${attrs.replace(/\s+/g, " ").trim()}>` : "") +
                (to ? `(docs ${to.replace("#", " ")}) ` : ""),
            )
          : "") +
        (tag === "code" ? "`" : "")
      );
    })
    .replace(/<\/code\s*>/g, "`")
    .replace(/<\/t[dh]\s*>/g, " | ")
    .replace(/<\/?\w[^>]*>/g, "")
    .replace(/[ \t]*\n[ \t]*(?![\n\-|#])/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/&(\w+);/g, (m, name) => ENTITIES[name] ?? m);
  // Kept pieces never hold another, so one pass puts them back.
  return text.replace(/\uE000(\d+)\uE000/g, (_, i) => kept[i]).trim();
}

const kebab = (text) =>
  text
    .replace(/&\w+;|<[^>]+>|\{\{.*?\}\}/gs, " ")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

/** A chapter's lede and sections. An `h2` holds the `h3`s below it. */
export function chapter(source) {
  const start = source.indexOf("<template>");
  const end = source.lastIndexOf("</template>");
  const body = source.slice(start + 10, end);
  const heads = [...body.matchAll(/<h([23])([^>]*)>([\s\S]*?)<\/h\1\s*>/g)].map(
    (m) => ({
      level: +m[1],
      id: /\bid="([^"]+)"/.exec(m[2])?.[1] ?? kebab(m[3]),
      title: plain(m[3]),
      at: m.index,
    }),
  );
  return {
    body,
    lede: plain(body.slice(0, heads[0]?.at)),
    script: source.slice(end + 11),
    // A heading made in a loop has no fixed name: read it with its parent.
    sections: heads
      .map((h, i) => ({
        ...h,
        markup: body.slice(
          h.at,
          heads.slice(i + 1).find((next) => next.level <= h.level)?.at,
        ),
      }))
      .filter((h) => h.id),
  };
}

/** The declarations of a chapter's script a section reads, directly or not. */
export function behind(script, markup) {
  const parts = script
    .replace(/<\/?script[^>]*>/g, "")
    .replace(/<style[\s\S]*/, "")
    .split(/\n(?=(?:\/\*\*|import |const |function |type |interface ))/)
    .map((text) => text.trim())
    .filter((text) => text && !/^import .*\.vue";$/s.test(text));
  const names = (text) => {
    const imported = /^import (?:type )?([\s\S]*?) from /.exec(text)?.[1];
    if (imported) return imported.match(/[\w$]+/g);
    const head = text.replace(/^\/\*\*[\s\S]*?\*\/\s*/, "");
    const m =
      /^(?:const|function|type|interface) (?:[{[]([^}\]]*)[}\]]|([\w$]+))/;
    const found = m.exec(head);
    return found?.[1]?.match(/[\w$]+/g) ?? (found?.[2] ? [found[2]] : []);
  };
  // Only what the template computes: a word of its prose is not a reference.
  const seen = new Set(
    [...markup.matchAll(/\{\{([\s\S]*?)\}\}|\s(?::|v-|@)[\w:.-]+="([^"]*)"/g)]
      .map((m) => m[1] ?? m[2])
      .join(" ")
      .match(/[\w$]+/g),
  );
  const used = new Set();
  for (let grew = true; grew;) {
    grew = false;
    for (const part of parts) {
      if (used.has(part) || !names(part).some((n) => seen.has(n))) continue;
      used.add(part);
      grew = true;
      if (!part.startsWith("import "))
        for (const word of part.match(/[\w$]+/g)) seen.add(word);
    }
  }
  return parts.filter((part) => used.has(part)).join("\n");
}

const load = (slug) => {
  const slugs = tracked(`${DOCS}/*.vue`).map((f) =>
    f.slice(DOCS.length + 1, -4),
  );
  if (!slugs.includes(slug))
    throw new Error(`No chapter "${slug}". They are ${slugs.join(", ")}.`);
  return chapter(read(`${DOCS}/${slug}.vue`));
};

/** The named sections of a chapter, or an error that lists the real ones. */
export function sectionsOf(slug, wanted) {
  const { body, sections, script } = load(slug);
  const one = (id) => {
    if (id === "all") return body;
    // A link may point inside a section: the innermost one that holds it.
    const found =
      sections.find((s) => s.id === id) ??
      sections.findLast((s) => s.markup.includes(` id="${id}"`));
    if (found) return found.markup;
    const ids = [...sections.map((s) => s.id), "all"].join(", ");
    throw new Error(`No section "${id}" in ${slug}. They are ${ids}.`);
  };
  const markup = wanted.map(one).join("\n");
  const code = behind(script, markup);
  return `${plain(markup)}${code ? `\n\n--- read by the text above ---\n${code}` : ""}`;
}

const outline = (slug) =>
  load(slug)
    .sections.map(
      (s) =>
        `${"  ".repeat(s.level - 1)}${s.id} (${kb(plain(s.markup))}) ${s.title}`,
    )
    .join("\n") || "  (no fixed sections: read `all`)";

/** What a source file is for and what it exports, each with its line. */
export function fileMap(path, source) {
  const line = (at) => source.slice(0, at).split("\n").length;
  if (path.endsWith(".css")) {
    // A stylesheet's parts are the comments that open them.
    const parts = [...source.matchAll(/^\/\*([\s\S]*?)\*\//gm)].map((m) => {
      const text = m[1].replace(/[─*]+/g, " ").replace(/\s+/g, " ").trim();
      return `  ${line(m.index)} ${text.slice(0, 70)}`;
    });
    return [`${path} (${source.split("\n").length} lines)`, ...parts].join(
      "\n",
    );
  }
  const top = /^\s*(?:#!.*\n)?(?:<script[^>]*>\s*)?\/\*\*([\s\S]*?)\*\//.exec(
    source,
  );
  const about = top?.[1].replace(/^\s*\* ?/gm, "").trim();
  const purpose = about?.replace(/\s+/g, " ").split(/(?<=[.:])\s/)[0];
  const vue = path.endsWith(".vue");
  // In the script `<Name` is a type argument, in the template a component.
  const script = vue ? source.search(/^<script/m) : 0;
  const names = new Map();
  const add = (name, at) => {
    const key = name.replace(/\s+/g, " ").trim();
    if (key && !names.has(key)) names.set(key, line(at));
  };
  if (vue) {
    for (const m of source.matchAll(/<[A-Z]\w+/g))
      if (script < 0 || m.index < script) add(m[0], m.index);
    for (const m of source.matchAll(
      /^(?:(?:async )?function|const|let|interface|type) (\{[^}]*\}|\[[^\]]*\]|[\w$]+)|\bdefine(?:Props|Emits)\b/gm,
    ))
      add(m[1] ?? m[0], m.index);
  } else {
    for (const m of source.matchAll(
      /^export (?:type )?\{([^}]*)\}|^export (default )?(?:async )?(?:const |let |function\*? )?([\w${[*][^=({<:;\n]*)/gm,
    )) {
      const block = m[1]?.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, "").split(",");
      const single = `${m[2] ?? ""}${m[3]?.startsWith("{") ? "" : m[3]}`;
      for (const name of block ?? [single]) add(name, m.index);
    }
  }
  const list = [...names].map(([name, at]) => `${name}:${at}`).join(", ");
  return `${path} (${source.split("\n").length} lines)${purpose ? ` ${purpose}` : ""}${list ? `\n  ${list}` : ""}`;
}

const ROLES = ".claude/roles";
/** Every role an agent can take, from the files themselves. */
export const roles = () =>
  readdirSync(join(ROOT, ROLES))
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.slice(0, -3))
    .sort();

/** One role's half: the model it runs on, and its notes. */
export function role(name = "", kind = "") {
  const suffix = name.replace(/^(check|fix)-/, "");
  if (!roles().includes(suffix))
    throw new Error(`No role "${name}". They are ${roles().join(", ")}.`);
  if (kind !== "check" && kind !== "fix")
    throw new Error("Say `check` or `fix` after the role.");
  const text = read(`${ROLES}/${suffix}.md`);
  const heading = kind === "check" ? "Check" : "Fix";
  return {
    model: new RegExp(`^${kind}: (\\w+)$`, "m").exec(text)?.[1],
    notes: part(text, heading),
  };
}

/** The text under one `##` heading of a note. */
const part = (text, heading) =>
  text
    .split(/\n(?=## )/)
    .find((s) => s.startsWith(`## ${heading}\n`))
    ?.trim();

function brief(name, kind) {
  const { notes } = role(name, kind);
  const protocol = read(".claude/agent-protocol.md");
  const own = kind === "check" ? "Checker" : "Fixer";
  return [part(protocol, "Both kinds"), part(protocol, own), notes].join(
    "\n\n",
  );
}

function main([command, ...args]) {
  if (command === "docs") {
    const [slug, ...wanted] = args;
    if (wanted.length) return sectionsOf(slug, wanted);
    if (slug) return `${load(slug).lede}\n\n${outline(slug)}`;
    return tracked(`${DOCS}/*.vue`)
      .map((f) => f.slice(DOCS.length + 1, -4))
      .map((s) => `${s}\n${outline(s)}`)
      .join("\n");
  }
  if (command === "map" && args.length) {
    const files = tracked(...args).filter((f) =>
      /\.(ts|mjs|js|vue|css)$/.test(f),
    );
    if (!files.length) throw new Error(`No source file in ${args.join(", ")}.`);
    return files.map((f) => fileMap(f, read(f))).join("\n");
  }
  if (command === "role") return brief(...args);
  throw new Error(
    "Use `docs [slug [section...]]`, `map <path>...` or `role <role> check|fix`.",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(main(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
