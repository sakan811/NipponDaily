import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The repo root, for the tests that read the project's own files. */
export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** A repo-relative file's text. */
export const read = (p: string): string => readFileSync(join(ROOT, p), "utf8");

/** Every file under `dir` with one of the extensions, as repo-relative paths. */
export const walk = (dir: string, exts: string[]): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory()
      ? walk(join(dir, d.name), exts)
      : exts.some((e) => d.name.endsWith(e))
        ? [join(dir, d.name)]
        : [],
  );

/** What `pattern` finds in the files, as "file:line match". */
export const matches = (files: string[], pattern: RegExp): string[] => {
  const every = new RegExp(
    pattern.source,
    `${pattern.flags.replace("g", "")}g`,
  );
  return files.flatMap((file) => {
    const text = read(file);
    return [...text.matchAll(every)].map(
      (m) =>
        `${file}:${text.slice(0, m.index).split("\n").length} ${m[0].trim()}`,
    );
  });
};

/** What `pnpm <name>` may be when it is not a script of `package.json`. */
export const PNPM_BUILTINS: ReadonlySet<string> = new Set(
  "add audit dlx exec i install remove run update vitest".split(" "),
);
