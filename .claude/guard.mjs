#!/usr/bin/env node
/**
 * The root rules a machine can hold, and the cap on heavy jobs, checked before
 * a tool runs: a refusal names the rule and what to do instead. Wired up in
 * `settings.json`. It stops slips, not intent: what a script does once it runs
 * is not seen.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../scripts/lib/cli.mjs";
import { programs, searched } from "./shell.mjs";

const GENERATED = /^data(?:$|\/(?:words|reference)(?:\/|$))/;
const MIGRATION = /^supabase\/migrations\/.+\.sql$/;
const NEW_COMMITS = [
  "commit",
  "merge",
  "cherry-pick",
  "revert",
  "am",
  "rebase",
];

/** Why this file may not be written, or undefined. */
function keptFile(file, published) {
  // An agent's own worktree sits inside the repo and holds the same files.
  const path = relative(ROOT, file).replace(
    /^\.claude\/worktrees\/[^/]+\//,
    "",
  );
  if (GENERATED.test(path))
    return `Rule 7: ${path} is generated. Fix its source or parser and run the matching \`pnpm data:*\` script (\`node .claude/look.mjs docs authoring commands\`).`;
  if (MIGRATION.test(path) && published(path))
    return `Rule 7: ${path} is on main and may have run. Add a new migration instead.`;
  return undefined;
}

/** The files a program writes, moves or removes, as far as its arguments say. */
function written(name, args) {
  const plain = args.filter((a) => a && !a.startsWith("-"));
  if (name === "git") return /^(?:rm|mv)$/.test(plain[0]) ? plain.slice(1) : [];
  if (/^(?:rm|mv|tee|touch|truncate|unlink|shred)$/.test(name)) return plain;
  if (/^(?:cp|install|ln|rsync)$/.test(name)) return plain.slice(-1);
  if (name === "dd")
    return args.filter((a) => a.startsWith("of=")).map((a) => a.slice(3));
  const inPlace = /^(?:-[a-zA-Z]*i|--in-place)/;
  if (/^(?:sed|perl)$/.test(name) && args.some((a) => inPlace.test(a))) {
    // The script is no file: it follows `-e`, or comes first without one.
    const script = (a) => /^-[a-zA-Z]*e$/.test(a ?? "");
    const files = args.filter(
      (a, i) => plain.includes(a) && !script(args[i - 1]),
    );
    return args.some(script) ? files : files.slice(1);
  }
  if (name === "find" && args.includes("-delete")) return searched(args);
  return [];
}

/** A path as the shell would find it. `~` and a variable are not expanded, so
 *  what they start is taken to lie outside the repo. */
const place = (base, path) => resolve(/^[~$]/.test(path) ? "/" : base, path);

/** The jobs that build or browse, by script name. */
const HEAVY =
  /^(?:build|visual|check-qa|test:(?:fast|coverage|e2e|e2e:dev)|assets:showcase)$/;

/** Whether a program is a heavy job (Memory in `CLAUDE.md`). */
function heavy(name, args) {
  if (name !== "pnpm") return false;
  const words = args.filter((a) => !/^(?:run|exec)$/.test(a));
  const at = words.findIndex((a) => !a.startsWith("-"));
  const [script, ...rest] = words.slice(at);
  if (rest.some((a) => /^(?:--help|-h)$/.test(a))) return false;
  if (script === "nuxt") return rest[0] === "build";
  if (script === "playwright") return rest[0] === "test";
  // Named files are a light run.
  if (/^(?:vitest|test|test:run)$/.test(script))
    return !rest.some((a) => a !== "run" && !a.startsWith("-"));
  return HEAVY.test(script);
}

/** A git call apart: the folder it works in, the subcommand, its arguments. */
function gitCall(args, dir) {
  let i = 0;
  for (; args[i]?.startsWith("-"); i++) {
    if (args[i] === "-C") dir = resolve(dir, args[i + 1] ?? "");
    if (/^-[Cc]$/.test(args[i])) i++;
  }
  return { dir, sub: args[i], rest: args.slice(i + 1) };
}

/** Whether a push from `branch` would change `main`. */
function pushesMain(rest, branch) {
  if (rest.some((a) => /^--(?:all|mirror|branches)$/.test(a))) return true;
  const [, ...refs] = rest.filter(
    (a, i) => !a.startsWith("-") && !/^(?:-o|--push-option)$/.test(rest[i - 1]),
  );
  return (refs.length ? refs : ["HEAD"]).some((ref) => {
    const to = ref.replace(/^\+/, "").split(":").pop();
    return (
      (/^(?:HEAD|@)$/.test(to) ? branch : to).replace(/^refs\/heads\//, "") ===
      "main"
    );
  });
}

/** Whether a `gh` call merges a pull request in another way than a rebase. */
function mergesOtherwise(args) {
  if (args[0] === "pr" && args[1] === "merge")
    return !args.some((a) => /^(?:--rebase|-r|--disable-auto|--help)$/.test(a));
  if (args[0] !== "api") return false;
  const merges = args.some((a) =>
    /\/pulls\/[^/]+\/(?:merge|ccr\/auto_merge)$/.test(a),
  );
  const puts = args.some(
    (a, i) =>
      /^(?:-X|--method=?)?(?:PUT|POST)$/i.test(a) &&
      (a.startsWith("-") || /^(?:-X|--method)$/.test(args[i - 1])),
  );
  return merges && puts && !args.includes("merge_method=rebase");
}

/** The checked-out branch of the folder a file is in, or will be made in. */
function branchOf(file, branch) {
  let dir = dirname(file);
  while (!existsSync(dir)) dir = dirname(dir);
  return branch(dir);
}

/**
 * Why this call is refused, or undefined when it may run.
 *
 * `branch(dir)`: the branch checked out in a folder, undefined when that is
 * another repository. `published(path)`: whether `main` holds the file.
 * `ignored(file)`: whether git ignores it, so that no branch holds it.
 */
export function refusal(
  call,
  branch,
  published = () => false,
  ignored = () => false,
) {
  const { tool_name: tool, tool_input: input = {}, cwd = ROOT } = call;
  if (/^(?:Edit|Write|NotebookEdit)$/.test(tool)) {
    const file = resolve(cwd, input.file_path ?? input.notebook_path ?? "");
    if (relative(ROOT, file).startsWith("..")) return undefined;
    const kept = keptFile(file, published);
    if (kept) return kept;
    if (branchOf(file, branch) === "main" && !ignored(file))
      return "Rule 1: you are on main. Create a branch, then edit.";
  }
  if (tool !== "Bash") return undefined;

  let at = cwd;
  let switched; // the branch an earlier part of the same line moves to
  for (const { name, args, files, capped } of programs(input.command ?? "")) {
    if (/^(?:cd|pushd)$/.test(name) && args[0]) at = place(at, args[0]);
    if (/^(?:npm|npx|yarn|pnpx|bunx?)$/.test(name))
      return `Rule 2: pnpm only, not ${name}.`;
    if (!capped && heavy(name, args))
      return `Memory: start a heavy job with the runner that caps it: node .claude/heavy.mjs ${name} ${args.join(" ")}`;
    for (const path of [...files, ...written(name, args)]) {
      const file = place(at, path);
      const kept = keptFile(file, published);
      if (kept) return kept;
      if (relative(ROOT, file).startsWith("..")) continue;
      const here = branchOf(file, branch);
      if (here && (switched ?? here) === "main" && !ignored(file))
        return `Rule 1: you are on main. Create a branch, then change ${path}.`;
    }
    if (name === "gh" && mergesOtherwise(args))
      return "Rule 2: rebase merge only (`merge_method=rebase`).";
    if (name !== "git") continue;

    const { dir, sub, rest } = gitCall(args, at);
    if (sub === "checkout" || sub === "switch") {
      const i = rest.findIndex((a) => /^-[bBcC]$/.test(a));
      if (i >= 0) switched = rest[i + 1];
      else if (rest.length === 1) switched = rest[0];
    }
    const moves = rest.some((a) => /^(?:-[fDM]|--force)$/.test(a));
    if (sub === "branch" && moves && rest.includes("main") && branch(dir))
      return "Rule 1: main is never moved or deleted by hand.";
    if (sub !== "push" && !NEW_COMMITS.includes(sub)) continue;
    const here = branch(dir);
    if (here === undefined) continue; // another repository
    const now = switched ?? here;
    if (sub === "push" && pushesMain(rest, now))
      return "Rule 1: never push to main. Push the branch.";
    const harmless = /^--(?:ff-only|abort|quit)$/;
    if (sub !== "push" && now === "main" && !rest.some((a) => harmless.test(a)))
      return `Rule 1: you are on main. Create a branch, then ${sub}.`;
  }
  return undefined;
}

const git = (dir, ...args) =>
  execFileSync("git", ["-C", dir, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
const repoOf = (dir) =>
  git(dir, "rev-parse", "--path-format=absolute", "--git-common-dir");

function branchIn(dir) {
  try {
    if (repoOf(dir) !== repoOf(ROOT)) return undefined;
    return git(dir, "branch", "--show-current");
  } catch {
    return undefined; // no repository there
  }
}

function onMain(path) {
  try {
    git(ROOT, "cat-file", "-e", `origin/main:${path}`);
    return true;
  } catch {
    return false;
  }
}

function isIgnored(file) {
  try {
    git(ROOT, "check-ignore", "-q", file);
    return true;
  } catch {
    return false;
  }
}

function main() {
  let call = "";
  process.stdin.on("data", (chunk) => (call += chunk));
  process.stdin.on("end", () => {
    let why;
    try {
      why = refusal(JSON.parse(call), branchIn, onMain, isIgnored);
    } catch (error) {
      // Any other exit code would let the call through unseen.
      why = `The guard could not read this call: ${error.message}`;
    }
    if (!why) return;
    console.error(why);
    process.exitCode = 2; // the call is refused and the reason read
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
