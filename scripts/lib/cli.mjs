/** What every data script starts from: the repo root and its command line. */
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);

export const args = process.argv.slice(2);

/** The value after `--name`, or undefined. */
export const flagValue = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};

/** The files under `paths` that git tracks or would, relative to the root. */
export const tracked = (...paths) =>
  execFileSync(
    "git",
    ["ls-files", "-z", "-co", "--exclude-standard", "--", ...paths],
    { cwd: ROOT, encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean);
