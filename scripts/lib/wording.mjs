/**
 * The text a reader meets, pulled out of the source, and what makes it hard to
 * read. The rules are in `shared/wording.ts`; this finds the text and applies
 * them.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { parse } from "vue/compiler-sfc";
import { chaptersOf } from "../../shared/docs.ts";
import {
  HARD_TERMS,
  PLAIN_WORDS,
  SENTENCE_WORDS,
} from "../../shared/wording.ts";
import { ROOT } from "./cli.mjs";
import { sha256Hex } from "./pinned-file.mjs";

/** Stands where the page prints a value or code. It counts as one word. */
export const VALUE = "…";

/** Hard text written before this check, by file. It may only get shorter. */
export const KNOWN = "test/server/wording-known.json";

/** Text that is not the app's own copy: the rules, which name the words they
 *  forbid, and the notes on why a word list was corrected. */
const NOT_SCANNED = new Set(["shared/wording.ts", "shared/meanings.ts"]);

/** Elements inside a sentence. Any other starts a text of its own. */
const INLINE = new Set(
  "a abbr b br cite code em i kbd mark q ruby s small span strong sub sup template time u JaText NuxtLink RichText".split(
    " ",
  ),
);
/** Attributes and object keys that never hold a sentence. */
const NOT_COPY =
  /^(?:class|ui|style|d|viewBox|points|transform|path|key|id|ref|to|href|src|icon|name|type|lang|rel|as|sizes|srcset|pattern|re)$/i;
const COPY_ATTRIBUTE =
  /^(?:title|label|alt|placeholder|description|summary|caption|note|hint|text|heading|message|aria-(?:label|description|valuetext))$/;
const COPY_DIRECTIVE = new Set(["bind", "if", "else-if", "text"]);

/** The node types of a Vue template, as its compiler numbers them. */
const NODE = { element: 1, text: 2, value: 5, attribute: 6, directive: 7 };

const squash = (text) => text.replace(/\s+/g, " ").trim();
const lineOf = (text, at) => text.slice(0, at).split("\n").length;

/** Whether a string of the code is a sentence: words with spaces between
 *  them, and no class list, query or path. */
function isProse(text) {
  const words = squash(text).split(" ");
  if (words.length < 3 || !/[a-z]{2}/i.test(text)) return false;
  if (/[{}<>=;\\]|\/\*|^\s*(?:select|insert|update)\s/i.test(text))
    return false;
  const coded = words.filter(
    (w) => /^[a-z\d[\]:/.%!-]+$/.test(w) && /[-:[\]/]/.test(w),
  );
  return coded.length < words.length / 3;
}

/** A string, a template or a sum of them, as the reader gets it. */
function joined(node) {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node))
    return (
      node.head.text +
      node.templateSpans.map((s) => VALUE + s.literal.text).join("")
    );
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const [left, right] = [joined(node.left), joined(node.right)];
    if (left !== undefined || right !== undefined)
      return (left ?? VALUE) + (right ?? VALUE);
  }
  return undefined;
}

/** The sentences a piece of code holds, each with its line in that piece. */
function inCode(code) {
  const file = ts.createSourceFile("x.ts", code, ts.ScriptTarget.Latest, true);
  const found = [];
  const visit = (node, within = false) => {
    if (ts.isImportDeclaration(node) || ts.isLiteralTypeNode(node)) return;
    if (
      ts.isPropertyAssignment(node) &&
      NOT_COPY.test(node.name.getText(file).replace(/["']/g, ""))
    )
      return;
    const text = joined(node);
    // A piece of a longer text was read with it; a value in one is its own.
    if (text !== undefined && !within && isProse(text))
      found.push({ text: squash(text), line: lineOf(code, node.getStart()) });
    ts.forEachChild(node, (child) =>
      visit(child, text !== undefined && !ts.isTemplateSpan(child)),
    );
  };
  visit(file);
  return found;
}

/** The texts of a Vue template: one for each block, its inline parts joined. */
function inMarkup(root) {
  const found = [];
  const add = (text, line) => {
    const said = squash(text);
    if (/[a-z]{2}/i.test(said)) found.push({ text: said, line });
  };
  const code = (expression) => {
    if (!expression?.content) return;
    for (const { text, line } of inCode(`(${expression.content})`))
      add(text, expression.loc.start.line + line - 1);
  };
  const flush = (into) => {
    if (into.line) add(into.text, into.line);
    into.text = "";
    into.line = undefined;
  };
  const put = (into, text, line) => {
    into.text += text;
    if (/\S/.test(text)) into.line ??= line;
  };
  const walk = (node, into) => {
    const { line } = node.loc.start;
    if (node.type === NODE.text) {
      const { content } = node;
      put(into, content, line + lineOf(content, content.search(/\S|$/)) - 1);
    }
    if (node.type === NODE.value) {
      put(into, VALUE, line);
      code(node.content);
    }
    if (node.type !== NODE.element) return;
    for (const p of node.props) {
      if (p.type === NODE.attribute && COPY_ATTRIBUTE.test(p.name))
        add(p.value?.content ?? "", p.loc.start.line);
      if (
        p.type === NODE.directive &&
        COPY_DIRECTIVE.has(p.name) &&
        !NOT_COPY.test(p.arg?.content ?? "")
      )
        code(p.exp);
    }
    if (node.tag === "pre" || node.tag === "svg") return;
    if (node.tag === "code") return put(into, VALUE, line);
    if (node.tag === "br") return put(into, " ", line);
    const inline =
      INLINE.has(node.tag) &&
      !(node.tag === "template" && node.props.some((p) => p.name === "slot"));
    if (inline && !node.children.length) return put(into, VALUE, line);
    if (!inline) flush(into);
    const own = inline ? into : { text: "" };
    for (const child of node.children) walk(child, own);
    if (!inline) flush(own);
  };
  const top = { text: "" };
  for (const child of root.children) walk(child, top);
  flush(top);
  return found;
}

/** The paragraphs, list items and table cells of a Markdown page. */
function inMarkdown(source) {
  const blank = (m) => m.replace(/[^\n]/g, "");
  const lines = source
    .replace(/^```[\s\S]*?^```/gm, blank)
    .replace(/<!--[\s\S]*?-->|<[^>]+>/g, blank)
    .replace(/`[^`\n]+`/g, VALUE)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__/g, "")
    .split("\n");
  const found = [];
  let open;
  lines.forEach((raw, i) => {
    const starts = /^\s*(?:[-*#>|]|\d+\.)/.test(raw);
    if (starts || !raw.trim()) open = undefined;
    for (const cell of raw.replace(/^\s*(?:[-*#>]+|\d+\.)\s/, "").split("|")) {
      if (!/[a-z]{2}/i.test(cell)) continue;
      if (open) open.text = squash(`${open.text} ${cell}`);
      else found.push((open = { text: squash(cell), line: i + 1 }));
      if (raw.includes("|")) open = undefined;
    }
  });
  return found;
}

/** Every text a file shows a reader, with the line it starts on. */
export function copyOf(path, source) {
  if (path.endsWith(".md")) return inMarkdown(source);
  if (!path.endsWith(".vue")) return inCode(source);
  const { descriptor } = parse(source, {
    filename: path,
    templateParseOptions: { whitespace: "preserve" },
  });
  const { template, script, scriptSetup } = descriptor;
  return [
    ...(template ? inMarkup(template.ast) : []),
    ...[scriptSetup, script].filter(Boolean).flatMap((block) =>
      inCode(block.content).map(({ text, line }) => ({
        text,
        line: block.loc.start.line + line - 1,
      })),
    ),
  ];
}

export const sentencesOf = (text) =>
  text
    // A "·" parts the items of a list set in one line.
    .split(/(?<=[.!?][”"’')]*)\s+(?=[“"‘'(]*[\p{Lu}\d…])|\s·\s/u)
    .filter((s) => /[a-z]{2}/i.test(s));

export const countWords = (sentence) =>
  sentence.match(/[\p{L}\p{N}…][\p{L}\p{N}…'’/.-]*/gu)?.length ?? 0;

const GUIDE = new Set([
  "app/pages/docs/index.vue",
  ...chaptersOf("The idea").map((c) => `app/pages/docs/${c.slug}.vue`),
]);
/** Who reads a file, which sets how long its sentences may be. */
export const surfaceOf = (path) => {
  if (GUIDE.has(path)) return "guide";
  return /^app\/pages\/docs\/|\.md$/.test(path) ? "manual" : "app";
};

const word = (pattern) =>
  new RegExp(`(?<![\\p{L}\\p{N}-])${pattern}(?![\\p{L}\\p{N}-])`, "iu");
const STIFF = PLAIN_WORDS.map((w) => ({ ...w, re: word(w.not) }));
const TERMS = HARD_TERMS.map((t) => ({
  ...t,
  re: word(t.pattern),
  // "beats (morae)", "morphemes (meaningful pieces)", "the okurigana begin: the…"
  explained: new RegExp(
    `\\([^)]*${word(t.pattern).source}[^)]*\\)|${word(t.pattern).source}[^.,;(:]{0,12}[(:]`,
    "iu",
  ),
}));

/** What is hard to read in one file: the sentence, its line, why and the fix. */
export function hardText(path, source) {
  const surface = surfaceOf(path);
  const most = SENTENCE_WORDS[surface];
  const texts = copyOf(path, source);
  const found = [];
  const add = (rule, line, sentence, why) => {
    const id = sha256Hex(`${rule} ${sentence}`).slice(0, 10);
    // One text may be written twice on a page: it is one thing to fix.
    if (!found.some((f) => f.id === id))
      found.push({ id, path, line, sentence, why });
  };
  for (const { text, line } of texts)
    for (const sentence of sentencesOf(text)) {
      const count = countWords(sentence);
      if (count > most)
        add(
          "long",
          line,
          sentence,
          `${count} words, at most ${most}: split it`,
        );
      for (const { re, shown, say } of STIFF)
        if (re.test(sentence))
          add(`stiff ${shown}`, line, sentence, `“${shown}”: say ${say}`);
    }
  if (surface !== "manual")
    for (const { term, plain, re, explained } of TERMS) {
      const first = texts.find(({ text }) => re.test(text));
      if (!first || texts.some(({ text }) => explained.test(text))) continue;
      const sentence = sentencesOf(first.text).find((s) => re.test(s));
      add(
        `term ${term}`,
        first.line,
        sentence ?? first.text,
        `“${term}” is not explained on this page: add (${plain}), or say that instead`,
      );
    }
  return found;
}

/** Every file with text for a reader. */
export const copyFiles = () =>
  execFileSync(
    "git",
    [
      "ls-files",
      "-z",
      "-co",
      "--exclude-standard",
      "--",
      "app",
      "server",
      "shared",
      "README.md",
    ],
    { cwd: ROOT, encoding: "utf8" },
  )
    .split("\0")
    .filter(
      (f) =>
        (f === "README.md" || /\.(?:vue|ts)$/.test(f)) &&
        !NOT_SCANNED.has(f) &&
        existsSync(join(ROOT, f)),
    );

export const readCopy = (path) => readFileSync(join(ROOT, path), "utf8");
export const allHardText = (files = copyFiles()) =>
  files.flatMap((f) => hardText(f, readCopy(f)));
export const knownText = () => JSON.parse(readCopy(KNOWN));

/** One finding as a line to read. */
export const tell = ({ path, line, why, sentence }) =>
  `${path}:${line} ${why}\n    ${sentence}`;
