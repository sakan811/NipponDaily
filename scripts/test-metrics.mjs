/**
 * Numbers for the test suite, over time: how long each stage takes, how much
 * memory it peaks at, how many tests and files it runs, how big the source and
 * the bundle are, and (from a `pnpm visual` run) how many pages and flows were
 * checked and what failed. Each run is one line in a history file, and the
 * table printed at the end shows the change since the run before.
 *
 *   pnpm metrics                       the vitest stages (unit, server, content) and the static facts
 *   pnpm metrics --stages unit,server  only these stages (add integration to build and request every route)
 *   pnpm metrics --visual DIR          also read DIR/report.json, written by pnpm visual --out DIR
 *   pnpm metrics --show                print the history table and run nothing
 *   pnpm metrics --history FILE        where the history lives (default: ~/.cache/nippondaily/metrics.jsonl)
 *
 * Stages run one at a time, never together: the machine this runs on is small.
 * The history is outside the repo on purpose, like the visual output.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ROOT, args, flagValue } from "./lib/cli.mjs";

const HISTORY =
  flagValue("--history") ?? join(homedir(), ".cache/nippondaily/metrics.jsonl");
const STAGES = (flagValue("--stages") ?? "unit,server,content")
  .split(",")
  .filter(Boolean);
const TMP = mkdtempSync(join(tmpdir(), "nd-metrics-"));

const readHistory = () =>
  existsSync(HISTORY)
    ? readFileSync(HISTORY, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];

/** Bytes under `dir`, optionally only files whose name matches `re`. */
const bytesIn = (dir, re = /./) => {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) n += bytesIn(p, re);
    else if (re.test(e.name)) n += statSync(p).size;
  }
  return n;
};

/** One vitest project, timed from outside; peak memory from GNU time when it exists. */
const runStage = (project) => {
  const json = join(TMP, `${project}.json`);
  const rss = join(TMP, `${project}.rss`);
  const cmd = ["pnpm", "exec", "vitest", "run", "--project", project];
  cmd.push("--reporter=json", `--outputFile=${json}`);
  const timed = existsSync("/usr/bin/time")
    ? ["/usr/bin/time", "-f", "%M", "-o", rss, ...cmd]
    : cmd;
  const t0 = Date.now();
  spawnSync(timed[0], timed.slice(1), { cwd: ROOT, stdio: "ignore" });
  const wallMs = Date.now() - t0;
  if (!existsSync(json)) return { stage: project, wallMs, ok: false };
  const r = JSON.parse(readFileSync(json, "utf8"));
  const files = r.testResults
    .map((t) => ({
      file: t.name.replace(`${ROOT}/`, ""),
      ms: Math.round(t.endTime - t.startTime),
    }))
    .sort((a, b) => b.ms - a.ms);
  return {
    stage: project,
    ok: r.success,
    wallMs,
    peakMB: existsSync(rss)
      ? Math.round(
          Number(readFileSync(rss, "utf8").trim().split("\n").pop()) / 1024,
        )
      : null,
    files: r.testResults.length,
    tests: r.numTotalTests,
    failed: r.numFailedTests,
    slowest: files.slice(0, 3),
  };
};

/** Facts about the code and the build that do not need a test run. */
const staticFacts = () => {
  const tracked = execFileSync("git", ["ls-files"], {
    cwd: ROOT,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const lines = (re) =>
    tracked
      .filter((f) => re.test(f) && !f.startsWith("data/"))
      .reduce(
        (n, f) => n + readFileSync(join(ROOT, f), "utf8").split("\n").length,
        0,
      );
  return {
    testFiles: tracked.filter((f) => /^test\/.*\.test\.ts$/.test(f)).length,
    e2eSpecs: tracked.filter((f) => /^e2e\/.*\.spec\.ts$/.test(f)).length,
    testLines: lines(/^(test|e2e)\/.*\.ts$/),
    sourceLines: lines(/^(app|server|shared|scripts)\/.*\.(ts|vue|mjs)$/),
    bundleJsKB: Math.round(
      bytesIn(join(ROOT, ".output/public/_nuxt"), /\.js$/) / 1024,
    ),
    bundleCssKB: Math.round(
      bytesIn(join(ROOT, ".output/public/_nuxt"), /\.css$/) / 1024,
    ),
  };
};

/** The summary of a `pnpm visual` run. */
const visualFacts = (dir) => {
  const p = join(dir, "report.json");
  if (!existsSync(p)) return null;
  const r = JSON.parse(readFileSync(p, "utf8"));
  const flows = r.flows ?? [];
  return {
    ok: r.ok,
    wallMs: r.wallMs ?? null,
    slowestPageMs: Math.max(0, ...(r.pages ?? []).map((p) => p.ms ?? 0)),
    slowestFlowMs: Math.max(0, ...flows.map((f) => f.ms ?? 0)),
    pages: r.pages?.length ?? 0,
    errors: r.errors?.length ?? 0,
    warns: r.warns?.length ?? 0,
    flows: flows.length,
    flowsFailed: flows.filter((f) => f.ok === false || f.error).length,
  };
};

const delta = (now, before, unit = "") => {
  if (before == null || now == null) return "";
  const d = now - before;
  return d === 0
    ? ""
    : ` (${d > 0 ? "+" : ""}${Math.round(d * 10) / 10}${unit})`;
};

const show = (history) => {
  const last = history.at(-1);
  const prev = history.at(-2);
  if (!last) return console.log("No runs recorded yet.");
  console.log(
    `\nRun ${last.at} on ${last.sha}${last.dirty ? " (uncommitted changes)" : ""}`,
  );
  for (const s of last.stages ?? []) {
    const b = prev?.stages?.find((x) => x.stage === s.stage);
    console.log(
      `  ${s.stage.padEnd(12)} ${s.ok ? "ok  " : "FAIL"} ${(s.wallMs / 1000).toFixed(1)}s${delta(s.wallMs / 1000, b && b.wallMs / 1000, "s")}` +
        `  ${s.peakMB ?? "?"}MB${delta(s.peakMB, b?.peakMB, "MB")}  ${s.tests ?? "?"} tests in ${s.files ?? "?"} files`,
    );
    for (const f of s.slowest ?? [])
      console.log(`      ${String(f.ms).padStart(6)}ms ${f.file}`);
  }
  console.log("  static   ", JSON.stringify(last.static));
  if (last.visual) console.log("  visual   ", JSON.stringify(last.visual));
  console.log(`\n${history.length} run(s) in ${HISTORY}`);
};

if (args.includes("--show")) {
  show(readHistory());
  process.exit(0);
}

const sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
  cwd: ROOT,
  encoding: "utf8",
}).trim();
const dirty =
  execFileSync("git", ["status", "--porcelain"], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim() !== "";
const stages = [];
for (const s of STAGES) {
  console.log(`running ${s}…`);
  stages.push(runStage(s));
}
const visualDir = flagValue("--visual");
const record = {
  at: new Date().toISOString(),
  sha,
  dirty,
  node: process.version,
  stages,
  static: staticFacts(),
  visual: visualDir ? visualFacts(visualDir) : null,
};
mkdirSync(dirname(HISTORY), { recursive: true });
appendFileSync(HISTORY, `${JSON.stringify(record)}\n`);
show(readHistory());
process.exit(stages.every((s) => s.ok) ? 0 : 1);
