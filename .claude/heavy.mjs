#!/usr/bin/env node
/**
 * Runs one heavy job so that the job dies and not the machine: one at a time
 * over every worktree, under a memory cap and a time limit. Linux and macOS.
 *
 *   heavy.mjs [--cap MB] [--time SECONDS] <command> [argument...]
 *   heavy.mjs --free      what is available, and the job that runs now
 *
 * The cap is a share of the memory available at the start. What a job uses is
 * the resident memory of its processes added up, so shared pages count more
 * than once: it stops a little early, never late.
 */
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SHARE = 0.4;
const SECONDS = 600;
/** What one test worker takes at its peak, with room to spare (measured: nine
 *  took 4.9 GB). */
const WORKER_MB = 700;
const MB = 1024 * 1024;
/** Set for the job, so that a heavy job inside it does not wait for itself. */
const INSIDE = "HEAVY_JOB";
const LOCK = join(tmpdir(), "nippondaily-heavy.json");

/** The runner's own options, and the command after them. */
export function options(argv) {
  const own = { cap: undefined, time: SECONDS };
  let i = 0;
  for (; /^--(?:cap|time)$/.test(argv[i] ?? ""); i += 2) {
    const value = Number(argv[i + 1]);
    if (!(value > 0)) throw new Error(`${argv[i]} needs a number above 0.`);
    own[argv[i].slice(2)] = value;
  }
  return { ...own, command: argv.slice(i) };
}

/** How many test workers fit under a cap, one core left for the rest. */
export const workers = (cap, cores = availableParallelism()) =>
  Math.max(1, Math.min(cores - 1, Math.floor(cap / WORKER_MB)));

/** A process and all it started, from `ps` rows: ids and memory in MB. */
export function family(rows, root) {
  const all = rows
    .trim()
    .split("\n")
    .map((row) => row.trim().split(/\s+/).map(Number));
  const ids = new Set([root]);
  for (let size = 0; size !== ids.size;) {
    size = ids.size;
    for (const [pid, parent, group] of all)
      if (ids.has(parent) || group === root) ids.add(pid);
  }
  const kb = all.reduce(
    (sum, [pid, , , rss]) => sum + (ids.has(pid) ? rss : 0),
    0,
  );
  return { ids: [...ids], mb: Math.round(kb / 1024) };
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
};

/** The job that holds the lock, or undefined when none runs. */
function running() {
  try {
    const job = JSON.parse(readFileSync(LOCK, "utf8"));
    return alive(job.pid) ? job : undefined;
  } catch {
    return undefined;
  }
}

function lock(command) {
  const note = JSON.stringify({ pid: process.pid, command: command.join(" ") });
  for (let tries = 0; tries < 2; tries++) {
    try {
      writeFileSync(LOCK, note, { flag: "wx" });
      return;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    const job = running();
    if (job)
      throw new Error(
        `A heavy job runs already (pid ${job.pid}): ${job.command}\nOne at a time: wait for it, or do light work until it ends.`,
      );
    rmSync(LOCK, { force: true }); // left by a job that died
  }
  throw new Error("Another heavy job started just now. Try again after it.");
}

function run({ cap, time, command: [name, ...args] }) {
  const free = Math.round(process.availableMemory() / MB);
  const most = Math.round(cap ?? free * SHARE);
  const nested = !!process.env[INSIDE];
  if (!nested) {
    lock([name, ...args]);
    process.on("exit", () => rmSync(LOCK, { force: true }));
  }
  const started = Date.now();
  // By a shell: a launcher without a `#!` line, as pnpm may be, needs one.
  const job = spawn("sh", ["-c", '"$0" "$@"', name, ...args], {
    stdio: "inherit",
    detached: !nested, // its own group, so that all of it can be stopped
    // Vitest reads its number of workers here.
    env: {
      VITEST_MAX_WORKERS: `${workers(most)}`,
      ...process.env,
      [INSIDE]: "1",
    },
  });
  job.on("error", (error) => {
    console.error(`heavy: ${error.message}`);
    process.exit(127);
  });
  let peak = 0;
  let why = "";
  let stopping = []; // the processes told to end
  const measure = () => {
    const rows = execFileSync("ps", ["-axo", "pid=,ppid=,pgid=,rss="], {
      encoding: "utf8",
      maxBuffer: 16 * MB,
    });
    return family(rows, job.pid);
  };
  const stop = (reason) => {
    if (why) return;
    why = reason;
    stopping = measure().ids;
    const send = (signal) => {
      for (const id of stopping)
        try {
          process.kill(id, signal);
        } catch {
          // ended already
        }
    };
    send("SIGTERM");
    setTimeout(() => send("SIGKILL"), 3000);
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.on(signal, () => stop(`stopped by ${signal}`));
  // A job inside another is measured by the outer runner.
  const watch =
    !nested &&
    setInterval(() => {
      let mb;
      try {
        ({ mb } = measure());
      } catch {
        return; // `ps` was refused once: the next look will do
      }
      peak = Math.max(peak, mb);
      if (mb > most) stop(`over the cap of ${most} MB`);
      else if (Date.now() - started > time * 1000)
        stop(`over the limit of ${time} s`);
    }, 500);
  job.on("exit", (code, signal) => {
    if (watch) clearInterval(watch);
    const finish = () => {
      if (!nested)
        console.error(
          `heavy: ${why || `exit ${code ?? signal}`}, ${Math.round((Date.now() - started) / 1000)} s, peak ${peak} MB of ${most} MB`,
        );
      process.exit(why ? 137 : (code ?? 1));
    };
    // What the job started may outlive it for a moment.
    const until = Date.now() + 5000;
    const ended = () =>
      Date.now() > until || !stopping.some(alive)
        ? finish()
        : setTimeout(ended, 100);
    ended();
  });
}

function main(argv) {
  if (argv[0] === "--free") {
    const free = Math.round(process.availableMemory() / MB);
    const job = running();
    console.log(
      `${free} MB available, ${availableParallelism()} cores, cap ${Math.round(free * SHARE)} MB\n${job ? `running (pid ${job.pid}): ${job.command}` : "no heavy job runs"}`,
    );
    return;
  }
  const own = options(argv);
  if (!own.command.length)
    throw new Error(
      "Use `heavy.mjs [--cap MB] [--time SECONDS] <command>...` or `--free`.",
    );
  run(own);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
