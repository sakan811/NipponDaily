#!/usr/bin/env node
/**
 * The state of one pipeline run: which checkers the changed files call for,
 * what each last said, and the one step to take next. The caller runs the
 * step, records its result here and asks again, until `DONE` or `HUMAN`.
 *
 *   run.mjs start [--base REF] [--all] [--release] [--check-only]
 *                 [--with a,b] [--only a,b]
 *   run.mjs next
 *   run.mjs record check-<suffix> pass|fail   (a fail's findings on stdin)
 *   run.mjs record fix-<suffix> done
 *   run.mjs record gate pass|fail
 *   run.mjs status
 *
 * A pass holds for the content it was given for: when a file in a checker's
 * scope changes, that checker alone is due again. `STAGES` is the only list of
 * triggers and of the order.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flagValue } from "../../../scripts/lib/cli.mjs";
import { role } from "../../look.mjs";

/** How many times one fixer may run before its findings go to a person. */
export const MAX_ROUNDS = 2;

const FLAGS = [
  "--base",
  "--all",
  "--release",
  "--check-only",
  "--with",
  "--only",
];

const DOCS = /^(README\.md$|app\/pages\/docs\/|shared\/docs\.ts$)/;
const CODE = /\.(vue|ts|mjs|js|css|sql)$/;
const UI =
  /^(app\/(?!pages\/docs\/)|public\/|shared\/seasons|nuxt\.config\.ts$|package\.json$)/;
/** The agent notes: only the repo checker judges them, whatever their folder. */
const NOTES = /^\.claude\/.*\.md$|(^|\/)(CLAUDE|AGENTS)\.md$/;
const SERVED = /^(server\/|shared\/|nuxt\.config\.ts$|package\.json$)/;

/** Cheap and basic first, so nothing costly judges code that does not compile.
 *  `on`: the paths that call for the checker. `release`: due before a release
 *  whatever changed. Neither: runs when named. `heavy`: builds or browses. */
export const STAGES = [
  {
    name: "source",
    agents: {
      code: { on: [CODE, /^package\.json$/] },
      data: {
        on: [/^(data|scripts|app\/data)\//, /^shared\/meanings\.ts$/],
      },
      dry: { on: [CODE] },
      repo: {
        on: [/^\.(github|claude)\//, /^[^/]+$/, NOTES],
        release: true,
      },
    },
  },
  {
    name: "behaviour",
    agents: {
      bugs: { release: true },
      feature: { on: [/^(app\/(?!pages\/docs\/)|server\/|shared\/)/] },
      security: { on: [SERVED, /^supabase\//], release: true, heavy: true },
    },
  },
  {
    name: "interface",
    agents: {
      theme: { on: [UI] },
      ux: { on: [UI] },
      viewport: { on: [UI], heavy: true },
      visual: { on: [UI], heavy: true },
      perf: { on: [UI, /^server\//], heavy: true },
      vercel: {
        on: [/^(server|public)\//, /^(nuxt\.config\.ts|vercel\.json)$/],
        release: true,
      },
    },
  },
  {
    name: "documents",
    agents: {
      docs: { on: [/^(?!\.claude\/)/] },
      "docs-quality": { on: [DOCS] },
      wording: { on: [DOCS, /^(app|server|shared)\/.*\.(vue|ts)$/] },
      "docs-security": {
        on: [DOCS, /^(app|public|\.github)\//],
        release: true,
      },
      gifs: {
        on: [UI, /^\.github\/.*\.gif$/, /^scripts\/record-showcase/],
        heavy: true,
      },
    },
  },
];

export const SUFFIXES = STAGES.flatMap((s) => Object.keys(s.agents));

/** The checkers a scope calls for, in order, each with the files it judges. */
export function planFor(files, { release, all, only = [], with: extra = [] }) {
  for (const name of [...only, ...extra])
    if (!SUFFIXES.includes(name))
      throw new Error(`No agent "${name}". They are ${SUFFIXES.join(", ")}.`);
  return STAGES.flatMap(({ name: stage, agents }) =>
    Object.entries(agents).flatMap(([suffix, rule]) => {
      const own = files.filter(
        (f) =>
          rule.on?.some((re) => re.test(f)) &&
          (suffix === "repo" || !NOTES.test(f)),
      );
      const named = only.includes(suffix) || extra.includes(suffix);
      const due = own.length > 0 || all || (release && rule.release);
      if (only.length ? !named : !named && !due) return [];
      return [
        {
          suffix,
          stage,
          heavy: !!rule.heavy,
          files: own.length ? own : files,
        },
      ];
    }),
  );
}

/** Where one checker stands, for the content its files hold now. */
export function standing({ hash }, record) {
  if (!record?.verdict || record.hash !== hash) return "due";
  if (record.verdict === "pass") return "pass";
  // A fixer that changed nothing, or used up its rounds, will not do better.
  return record.stuck || (record.rounds ?? 0) >= MAX_ROUNDS ? "human" : "fail";
}

/** The one step to take now. `plan` items carry `hash`; `gate` is the hash of
 *  the whole scope. */
export function nextStep({ plan, gate, state, checkOnly }) {
  const at = (item) => standing(item, state.agents[item.suffix]);
  for (const { name: stage } of STAGES) {
    const items = plan.filter((item) => item.stage === stage);
    const due = items.find((item) => at(item) === "due");
    if (due) return { do: "check", ...due };
    const failed = items.find((item) => at(item) === "fail");
    if (failed && !checkOnly) return { do: "fix", ...failed };
  }
  const left = plan.filter((item) => at(item) !== "pass");
  if (checkOnly) return { do: "triage", left };
  if (state.gate?.hash !== gate) return { do: "gate" };
  if (state.gate.verdict === "fail")
    return state.gate.fails > MAX_ROUNDS
      ? { do: "human", left, gate: true }
      : { do: "repair" };
  return left.length ? { do: "human", left } : { do: "done" };
}

/** What a new run takes over from the last one here. A pass stays, for the
 *  content it was given for. A failure stays due whatever the new flags say:
 *  judged again if anything changed since, else with no new rounds. */
export function carried({ agents, scope }, now) {
  const failed = Object.keys(agents).filter(
    (s) => agents[s].verdict !== "pass",
  );
  const kept = (s, r) => {
    if (!failed.includes(s)) return { ...r, rounds: 0 };
    return scope === now ? r : { findings: r.findings };
  };
  return {
    failed,
    scope: now,
    agents: Object.fromEntries(
      Object.entries(agents).map(([s, r]) => [s, kept(s, r)]),
    ),
  };
}

/** The state after a result is recorded. */
export function recorded(state, plan, gate, name, verdict, findings = "") {
  const allowed = name.startsWith("fix-") ? ["done"] : ["pass", "fail"];
  if (!allowed.includes(verdict))
    throw new Error(`Record ${name} as ${allowed.join(" or ")}.`);
  if (name === "gate") {
    const fails = (state.gate?.fails ?? 0) + (verdict === "fail" ? 1 : 0);
    return { ...state, scope: gate, gate: { hash: gate, verdict, fails } };
  }
  const [, kind, suffix] = /^(check|fix)-(.+)$/.exec(name) ?? [];
  const item = plan.find((p) => p.suffix === suffix);
  if (!item) throw new Error(`"${name}" is not in this run.`);
  // A verdict speaks for the files the checker was given, not for later ones.
  const { asked } = state;
  if (kind === "check" && asked?.suffix === suffix && asked.hash !== item.hash)
    throw new Error(
      `The files of ${name} changed while it ran: take \`next\` and run it again.`,
    );
  const before = state.agents[suffix] ?? {};
  const after =
    kind === "fix"
      ? {
          ...before,
          rounds: (before.rounds ?? 0) + 1,
          // Changed something, here or beyond its files: judge it again.
          ...(state.scope === gate ? { stuck: true } : { verdict: undefined }),
        }
      : {
          ...before,
          hash: item.hash,
          verdict,
          findings,
          stuck: false,
        };
  return {
    ...state,
    scope: gate,
    agents: { ...state.agents, [suffix]: after },
  };
}

// ---- the command line ------------------------------------------------------

function main() {
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim();
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 1 << 28,
    });
  const paths = (...args) =>
    git(...args, "-z")
      .split("\0")
      .filter(Boolean);
  const branch = git("branch", "--show-current").trim() || "detached";
  // Inside git's own folder: never committed, and no part of any scope.
  const file = resolve(
    root,
    git("rev-parse", "--git-path", "pipeline").trim(),
    `${branch.replace(/[^\w.-]+/g, "-")}.json`,
  );

  const exists = (ref) => {
    try {
      return !!git("rev-parse", "--verify", "--quiet", ref);
    } catch {
      return false;
    }
  };

  const [command, ...args] = process.argv.slice(2);
  const flag = (name) => args.includes(name);
  const list = (name) => flagValue(name)?.split(",").filter(Boolean) ?? [];

  const load = () => {
    if (!existsSync(file)) throw new Error("No run here: `start` one first.");
    return JSON.parse(readFileSync(file, "utf8"));
  };
  const save = (state) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(state, null, 1)}\n`);
  };

  /** The scope as it is now: files may have joined it since the start. */
  const look = ({ options }) => {
    // A trailing slash is another repository inside this one: not ours to judge.
    const untracked = paths(
      "ls-files",
      "--others",
      "--exclude-standard",
    ).filter((path) => !path.endsWith("/"));
    const dirty = new Set([
      ...paths("diff", "--no-renames", "--name-only", "HEAD"),
      ...untracked,
    ]);
    const files = options.all
      ? [...new Set([...paths("ls-files"), ...untracked])]
      : [
          ...new Set([
            ...paths(
              "diff",
              "--no-renames",
              "--name-only",
              git("merge-base", options.base, "HEAD").trim(),
            ),
            ...untracked,
          ]),
        ];
    // Committed content by git's own ids, the rest by reading it.
    const ids = new Map(
      paths("ls-tree", "-r", "HEAD").map((line) => {
        const [meta, path] = line.split("\t");
        return [path, meta.split(" ")[2]];
      }),
    );
    const id = (path) => {
      if (!dirty.has(path)) return ids.get(path) ?? "gone";
      const at = join(root, path);
      return existsSync(at) ? git("hash-object", "--", path).trim() : "gone";
    };
    const known = new Map(files.map((path) => [path, id(path)]));
    const hash = (some) =>
      createHash("sha256")
        .update(
          [...some]
            .sort()
            .map((f) => `${f} ${known.get(f)}`)
            .join("\n"),
        )
        .digest("hex")
        .slice(0, 16);
    const plan = planFor(files, options).map((item) => ({
      ...item,
      hash: hash(item.files),
    }));
    return { files, plan, gate: hash(files) };
  };

  /** Prints the step to take. A check is noted with the content it is for. */
  const say = (state, { note = true } = {}) => {
    const { files, plan, gate } = look(state);
    if (!files.length) return console.log("NEXT: DONE (nothing changed)");
    const step = nextStep({
      plan,
      gate,
      state,
      checkOnly: state.options.checkOnly,
    });
    if (note && step.do === "check")
      save({ ...state, asked: { suffix: step.suffix, hash: step.hash } });
    const names = (items) => items.map((i) => i.suffix).join(", ");
    const findings = (items) =>
      items.map((i) => `${i.suffix}:\n${state.agents[i.suffix].findings}`);
    const agent = (kind) =>
      `AGENT: ${kind}, model ${role(step.suffix, kind).model}, role ${step.suffix}`;
    const lines = {
      check: () => [
        `NEXT: run check-${step.suffix} (${step.stage}${step.heavy ? ", heavy" : ""})`,
        agent("check"),
        `SCOPE: ${step.files.length > 40 ? `${step.files.length} files, ${state.options.all ? "the whole repo" : `git diff $(git merge-base ${state.options.base} HEAD) plus untracked files`}` : step.files.join(" ")}`,
      ],
      fix: () => [
        `NEXT: run fix-${step.suffix} (round ${(state.agents[step.suffix].rounds ?? 0) + 1} of ${MAX_ROUNDS})`,
        agent("fix"),
        "FINDINGS:",
        state.agents[step.suffix].findings,
      ],
      gate: () => [
        "NEXT: run `node .claude/heavy.mjs pnpm check-qa` and record the gate",
      ],
      repair: () => ["NEXT: repair what `pnpm check-qa` reported"],
      triage: () => [
        `NEXT: TRIAGE: ${names(step.left) || "nothing failed"}`,
        ...findings(step.left),
      ],
      human: () => [
        `NEXT: HUMAN: ${[names(step.left), step.gate && "gate"].filter(Boolean).join(", ")}`,
        ...findings(step.left),
      ],
      done: () => ["NEXT: DONE"],
    };
    console.log(lines[step.do]().join("\n"));
  };

  if (command === "start") {
    // A flag with a typing error would quietly run something else.
    const unknown = args.find((a) => a.startsWith("-") && !FLAGS.includes(a));
    if (unknown)
      throw new Error(`No flag ${unknown}. They are ${FLAGS.join(", ")}.`);
    const last = existsSync(file) ? load() : { agents: {} };
    // An audit's findings are a list to choose from, not debts of this change.
    const old = last.options?.checkOnly ? last.before : last;
    const options = {
      base:
        flagValue("--base") ?? (exists("origin/main") ? "origin/main" : "main"),
      all: flag("--all"),
      release: flag("--release"),
      checkOnly: flag("--check-only"),
      only: list("--only"),
      with: list("--with"),
    };
    let state = { options, agents: {}, before: old };
    if (!options.checkOnly) {
      const { failed } = carried(old);
      options.with = [...new Set([...options.with, ...failed])];
      const { agents, scope } = carried(old, look({ options }).gate);
      state = {
        options,
        agents,
        scope,
        ...(old.gate && { gate: { ...old.gate, fails: 0 } }),
      };
    }
    const { files, plan } = look(state);
    save(state);
    console.log(
      `${files.length} files: ${plan.map((p) => p.suffix).join(", ")}`,
    );
    say(state);
  } else if (command === "next") {
    say(load());
  } else if (command === "record") {
    const [name = "", verdict] = args;
    const findings =
      verdict === "fail" && !process.stdin.isTTY
        ? readFileSync(0, "utf8").trim()
        : "";
    if (verdict === "fail" && name !== "gate" && !findings)
      throw new Error("A failed check needs its findings on stdin.");
    const state = load();
    const { plan, gate } = look(state);
    const after = recorded(state, plan, gate, name, verdict, findings);
    save(after);
    say(after);
  } else if (command === "status") {
    const state = load();
    const { plan } = look(state);
    for (const item of plan) {
      const r = state.agents[item.suffix];
      console.log(
        `${item.stage.padEnd(10)} ${item.suffix.padEnd(14)} ${standing(item, r).padEnd(6)} ${r?.rounds ?? 0} fix rounds`,
      );
    }
    say(state, { note: false });
  } else {
    throw new Error("Use start, next, record or status.");
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
