/** Runs the built app for a script that drives it in a browser. */
import { spawn } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./cli.mjs";

/** The newest modification time (ms) of any file under `dir`, 0 if it is missing. */
const newest = (dir) => {
  let t = 0;
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else t = Math.max(t, statSync(p).mtimeMs);
    }
  };
  if (existsSync(dir)) walk(dir);
  return t;
};

/** What a build is made from: the folders and files whose change makes it stale. */
const BUILD_INPUT_DIRS = ["app", "shared", "server", "public", "types", "data"];
const BUILD_INPUT_FILES = ["nuxt.config.ts", "package.json", "pnpm-lock.yaml"];

/** Whether `.output` exists and is newer than everything it is built from, so a
 *  test or a script can use it instead of building again. */
export const buildIsFresh = () => {
  const built = join(ROOT, ".output/server/index.mjs");
  if (!existsSync(built)) return false;
  const source = Math.max(
    ...BUILD_INPUT_DIRS.map((d) => newest(join(ROOT, d))),
    ...BUILD_INPUT_FILES.map((f) => statSync(join(ROOT, f)).mtimeMs),
  );
  return statSync(built).mtimeMs >= source;
};

/** Whether the app answers at `base`. */
export const isUp = async (base) => {
  try {
    return (await fetch(base)).ok;
  } catch {
    return false;
  }
};

/** A module that moves a process's clock by `ms`, for `node --import`. */
const clockMovedBy = (ms) =>
  `data:text/javascript,${encodeURIComponent(
    `const Real = Date;
     globalThis.Date = class extends Real {
       constructor(...args) { super(...(args.length ? args : [Real.now() + ${ms}])); }
       static now() { return Real.now() + ${ms}; }
     };`,
  )}`;

/** Starts `.output` on `port` and waits until it answers at `base`; the caller
 *  kills the process it returns. With `at` (a Date), the app runs as if it had
 *  been started then. */
export const startBuiltServer = async (port, base, { at } = {}) => {
  // A server already there may be an older build, and would be taken for this one.
  if (await isUp(base))
    throw new Error(`Something already answers on ${base}; stop it first.`);
  const clock = at ? ["--import", clockMovedBy(at - Date.now())] : [];
  const server = spawn("node", [...clock, ".output/server/index.mjs"], {
    cwd: ROOT,
    env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    if (await isUp(base)) return server;
    await new Promise((r) => setTimeout(r, 200));
  }
  server.kill();
  throw new Error(`The built app did not answer on ${base}; run pnpm build.`);
};
