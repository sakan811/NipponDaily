#!/usr/bin/env node
/**
 * The root rules a machine can hold, checked before a tool runs: a refusal
 * names the rule and what to do instead. Wired up in `settings.json`.
 */
import { execFileSync } from "node:child_process";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../scripts/lib/cli.mjs";

const GENERATED = /^data\/(words|reference)\//;
/** The start of a command: the line's, or after `;`, `&&`, `|` or `(`. */
const at = "(?:^|[\\n;&|(])\\s*(?:\\w+=\\S+\\s+)*";
const OTHER_MANAGERS = new RegExp(`${at}(npm|npx|yarn)(?=\\s|$)`);
const COMMIT = new RegExp(`${at}git (?:-C \\S+ )?commit\\b`);
const PUSH_MAIN = new RegExp(
  `${at}git (?:-C \\S+ )?push\\b[^\\n;&|]*[\\s:]main(?=\\s|$)`,
);

/** Why this call is refused, or undefined when it may run. */
export function refusal({ tool_name: tool, tool_input: input = {} }, branch) {
  if (tool === "Edit" || tool === "Write") {
    const path = relative(ROOT, input.file_path ?? "");
    if (path.startsWith("..")) return undefined;
    if (GENERATED.test(path))
      return `Rule 7: ${path} is generated. Fix its source or parser and run the matching \`pnpm data:*\` script (\`node .claude/look.mjs docs authoring commands\`).`;
    if (branch() === "main")
      return "Rule 1: you are on main. Create a branch, then edit.";
  }
  if (tool === "Bash") {
    // What a heredoc holds is text, not commands.
    const command = (input.command ?? "").replace(
      /<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g,
      "$3",
    );
    const other = OTHER_MANAGERS.exec(command)?.[1];
    if (other) return `Rule 2: pnpm only, not ${other}.`;
    if (PUSH_MAIN.test(command))
      return "Rule 1: never push to main. Push the branch.";
    if (COMMIT.test(command) && branch() === "main")
      return "Rule 1: you are on main. Create a branch, then commit.";
  }
  return undefined;
}

function main() {
  let call = "";
  process.stdin.on("data", (chunk) => (call += chunk));
  process.stdin.on("end", () => {
    const why = refusal(JSON.parse(call), () =>
      execFileSync("git", ["branch", "--show-current"], {
        cwd: ROOT,
        encoding: "utf8",
      }).trim(),
    );
    if (!why) return;
    console.error(why);
    process.exitCode = 2; // the call is refused and the reason read
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
