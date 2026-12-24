/** How a builder of one committed file ends: write it, or with `--check` compare. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, args } from "./cli.mjs";

/**
 * Writes `next` to `file` (a path from the repo root) and prints `Wrote …` with
 * `note`. With `--check` nothing is written: the run fails, naming the
 * `command` to run, when the committed file differs.
 */
export function writeOrCheck({ file, next, command, note }) {
  const path = join(ROOT, file);
  if (!args.includes("--check")) {
    writeFileSync(path, next);
    console.log(`Wrote ${file}: ${note}`);
    return;
  }
  if ((existsSync(path) ? readFileSync(path, "utf8") : "") !== next) {
    console.error(`${file} is out of date: run ${command}`);
    process.exit(1);
  }
  console.log(`Checked ${file}`);
}
