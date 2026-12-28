/**
 * Lists the text that is hard to read, by the rules in `shared/wording.ts`.
 *
 *   pnpm wording                 what is new, then how much old text is left
 *   pnpm wording <path>...       everything hard in those files or folders
 *   pnpm wording --read <path>   only the text of those files, to read it cold
 *   pnpm wording --all           everything, old text too
 *   pnpm wording --prune         takes what was fixed off the list of old text
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { format } from "prettier";
import { args, ROOT } from "./lib/cli.mjs";
import {
  allHardText,
  copyFiles,
  copyOf,
  KNOWN,
  knownText,
  readCopy,
  tell,
} from "./lib/wording.mjs";

const FLAGS = ["--read", "--all", "--prune"];
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const unknown = args.find((a) => a.startsWith("-") && !FLAGS.includes(a));
if (unknown) fail(`No flag ${unknown}. They are ${FLAGS.join(", ")}.`);

const paths = args
  .filter((a) => !a.startsWith("-"))
  .map((a) => a.replace(/^\.\/|\/$/g, ""));
const files = copyFiles().filter(
  (f) => !paths.length || paths.some((p) => f === p || f.startsWith(`${p}/`)),
);
if (!files.length) fail(`No text for a reader in ${paths.join(", ")}.`);

if (args.includes("--read")) {
  if (!paths.length) fail("Name the files to read.");
  for (const file of files) {
    console.log(`\n${file}`);
    for (const { text, line } of copyOf(file, readCopy(file)))
      console.log(`${line}: ${text}`);
  }
} else if (args.includes("--prune")) {
  if (paths.length) fail("--prune reads every file: name none.");
  // Only ever takes away: new hard text is rewritten, not put on the list.
  const now = new Set(allHardText().map((f) => `${f.path} ${f.id}`));
  const left = Object.entries(existsSync(join(ROOT, KNOWN)) ? knownText() : {})
    .map(([file, ids]) => [file, ids.filter((id) => now.has(`${file} ${id}`))])
    .filter(([, ids]) => ids.length);
  writeFileSync(
    join(ROOT, KNOWN),
    await format(JSON.stringify(Object.fromEntries(left)), { parser: "json" }),
  );
  console.log(`${left.flatMap(([, ids]) => ids).length} old texts left.`);
} else {
  const known = knownText();
  const found = allHardText(files);
  const fresh = found.filter((f) => !known[f.path]?.includes(f.id));
  const shown = paths.length || args.includes("--all") ? found : fresh;
  for (const finding of shown) console.log(tell(finding));
  console.log(
    `\n${fresh.length} new, ${found.length - fresh.length} written before the check.`,
  );
  if (fresh.length) process.exitCode = 1;
}
