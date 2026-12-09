/** Runs the built app for a script that drives it in a browser. */
import { spawn } from "node:child_process";
import { ROOT } from "./cli.mjs";

/** Whether the app answers at `base`. */
export const isUp = async (base) => {
  try {
    return (await fetch(base)).ok;
  } catch {
    return false;
  }
};

/** Starts `.output` on `port` and waits until it answers at `base`; the caller
 *  kills the process it returns. */
export const startBuiltServer = async (port, base) => {
  // A server already there may be an older build, and would be taken for this one.
  if (await isUp(base))
    throw new Error(`Something already answers on ${base}; stop it first.`);
  const server = spawn("node", [".output/server/index.mjs"], {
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
