#!/usr/bin/env node
/**
 * The root rules a machine can hold, checked before a tool runs: a refusal
 * names the rule and what to do instead. Wired up in `settings.json`. It stops
 * slips, not intent: what a script does once it runs is not seen.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../scripts/lib/cli.mjs";
import { programs } from "./shell.mjs";

const GENERATED = /^data(?:$|\/(?:words|reference)(?:\/|$))/;
const MIGRATION = /^supabase\/migrations\/.+\.sql$/;
const NEW_COMMITS = ["commit", "merge", "cherry-pick", "revert", "am"];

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
  const plain = args.filter((a) => !a.startsWith("-"));
  if (name === "git") return /^(?:rm|mv)$/.test(plain[0]) ? plain.slice(1) : [];
  if (/^(?:rm|mv|tee|truncate|unlink|shred)$/.test(name)) return plain;
  if (/^(?:cp|install|ln|rsync)$/.test(name)) return plain.slice(-1);
  if (name === "dd")
    return args.filter((a) => a.startsWith("of=")).map((a) => a.slice(3));
  const inPlace = /^(?:-[a-zA-Z]*i|--in-place)/;
  if (/^(?:sed|perl)$/.test(name) && args.some((a) => inPlace.test(a)))
    return plain;
  return [];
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

/**
 * Why this call is refused, or undefined when it may run.
 *
 * `branch(dir)`: the branch checked out in a folder, undefined when that is
 * another repository. `published(path)`: whether `main` holds the file.
 */
export function refusal(call, branch, published = () => false) {
  const { tool_name: tool, tool_input: input = {}, cwd = ROOT } = call;
  if (/^(?:Edit|Write|NotebookEdit)$/.test(tool)) {
    const file = resolve(cwd, input.file_path ?? input.notebook_path ?? "");
    if (relative(ROOT, file).startsWith("..")) return undefined;
    const kept = keptFile(file, published);
    if (kept) return kept;
    let dir = dirname(file);
    while (!existsSync(dir)) dir = dirname(dir);
    if (branch(dir) === "main")
      return "Rule 1: you are on main. Create a branch, then edit.";
  }
  if (tool !== "Bash") return undefined;

  let at = cwd;
  let switched; // the branch an earlier part of the same line moves to
  for (const { name, args, files } of programs(input.command ?? "")) {
    if (name === "cd" && args[0]) at = resolve(at, args[0]);
    if (/^(?:npm|npx|yarn)$/.test(name))
      return `Rule 2: pnpm only, not ${name}.`;
    for (const file of [...files, ...written(name, args)]) {
      const kept = keptFile(resolve(at, file), published);
      if (kept) return kept;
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

function main() {
  let call = "";
  process.stdin.on("data", (chunk) => (call += chunk));
  process.stdin.on("end", () => {
    let why;
    try {
      why = refusal(JSON.parse(call), branchIn, onMain);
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
