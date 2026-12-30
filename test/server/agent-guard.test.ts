import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { read, ROOT } from "../helpers/repo";
import { refusal } from "../../.claude/guard.mjs";
import { programs } from "../../.claude/shell.mjs";

/** The hook that holds root rules 1, 2 and 7. A refusal that was wrong, or a
 *  break that got through, becomes a line here. */

const MERGED = "supabase/migrations/20261223065420_reviews.sql";
const on =
  (branch: string | undefined) =>
  (tool_name: string, tool_input: object): string | undefined =>
    refusal(
      { tool_name, tool_input },
      () => branch,
      (path: string) => path === MERGED,
    );
const bash = (command: string, branch: string | undefined = "topic") =>
  on(branch)("Bash", { command });
const at = (path: string) => ({ file_path: `${ROOT}${path}` });

describe("the guard, on a file tool", () => {
  it("keeps generated data as it was generated", () => {
    const topic = on("topic");
    expect(topic("Edit", at("data/words/2015-04.json"))).toMatch(/Rule 7/);
    expect(topic("Write", at("data/reference/x.json"))).toMatch(/Rule 7/);
    expect(
      topic("Edit", at(".claude/worktrees/a/data/words/2015-04.json")),
    ).toMatch(/Rule 7/);
    expect(
      topic("NotebookEdit", { notebook_path: `${ROOT}data/words/x.ipynb` }),
    ).toMatch(/Rule 7/);
    expect(topic("Edit", at("data/word-plan/x.json"))).toBeUndefined();
  });

  it("keeps a migration that is on main, and lets a new one be written", () => {
    expect(on("topic")("Edit", at(MERGED))).toMatch(/new migration/);
    const next = "supabase/migrations/20990101000000_next.sql";
    expect(on("topic")("Write", at(next))).toBeUndefined();
  });

  it("keeps main from being edited, also in a folder not made yet", () => {
    expect(on("main")("Edit", at("README.md"))).toMatch(/Rule 1/);
    expect(on("main")("Write", at("app/new/folder/x.ts"))).toMatch(/Rule 1/);
    expect(on("main")("Write", { file_path: "/tmp/x.txt" })).toBeUndefined();
  });
});

describe("the guard, on a command", () => {
  it.each([
    "npm i",
    "cd x && npx vitest",
    "CI=1 yarn",
    "sudo -u x npm i",
    "timeout -k 5 60 npx foo",
    "env A=1 npm i",
    "bash -lc 'cd x; npm i'",
    "if true; then npm i; fi",
    'echo "$(npm root)"',
    "/usr/bin/npm i",
    "pnpx foo",
    "bunx foo",
    "corepack npm i",
    "caffeinate -i npm i",
    "gh pr merge 1 --squash",
    "gh api -X PUT repos/a/b/pulls/1/merge -f merge_method=squash",
    "gh api --method PUT repos/a/b/pulls/1/ccr/auto_merge",
  ])("rule 2 refuses %s", (c) => expect(bash(c)).toMatch(/Rule 2/));

  it.each([
    "git push origin main",
    "git push origin HEAD:main",
    "git push origin topic:refs/heads/main",
    "git push origin +main",
    'git push -o x origin "main"',
    "git push --delete origin main",
    "git push --all",
    "git checkout main && git push",
    "git switch main; git commit -m x",
  ])("rule 1 refuses %s", (c) => expect(bash(c)).toMatch(/Rule 1/));

  it.each([
    "git commit -m x",
    "git -c a=b commit -m x",
    "git push",
    "git push origin HEAD",
    "git merge topic",
    "git cherry-pick abc",
  ])("rule 1 refuses %s while on main", (c) => {
    expect(bash(c, "main")).toMatch(/Rule 1/);
    expect(bash(c)).toBeUndefined();
    // Another repository keeps its own rules.
    expect(on(undefined)("Bash", { command: c })).toBeUndefined();
  });

  it.each([
    "sed -i s/a/b/ data/words/2026-01.json",
    "echo x > data/reference/a.json",
    "cat x | tee -a data/words/a.json",
    "cd data && rm words/a.json",
    "cp /tmp/a.json data/words/a.json",
    "git rm data/words/a.json",
    "touch data/words/new.json",
    "pushd data; rm words/a.json",
    "find data/words -name x -delete",
    "find data/words -exec sed -i s/a/b/ {} +",
    "perl -pi -e s/a/b/ data/words/a.json",
    "rm -rf data",
    `cat > ${MERGED} <<'E'\nselect 1;\nE`,
  ])("rule 7 refuses %s", (c) => expect(bash(c)).toMatch(/Rule 7/));

  it.each([
    "pnpm i",
    "rg npm README.md",
    "command -v npm",
    "cat <<'E'\nnpm i\nE",
    "git commit -F - <<'E'\nfix: x > data/words/a.json; npm i\nE",
    'git commit -m "say (npm i) > data/words/a; git push origin main"',
    "git push -u origin topic",
    "git push origin topic # not main",
    "git push origin main-menu",
    "git log origin/main..HEAD",
    "git checkout -b topic2 && git commit -m x",
    "cat data/words/a.json > /tmp/a.json",
    "cp data/words/a.json /tmp/",
    "sed -n 1,5p data/words/a.json 2>/dev/null",
    "pnpm data:words 2>&1 | tail -3",
    "cd data && sed -i '' s/a/b/ word-plan/x.json",
    "find data/words -name x",
    "find data/words -exec cat {} +",
    "gh api repos/a/b/pulls/1/merge",
    "gh api -X PUT repos/a/b/pulls/1/merge -f merge_method=rebase",
    "echo 'unclosed",
    "",
  ])("lets %s run", (c) => expect(bash(c)).toBeUndefined());

  it.each([
    "sed -i '' s/a/b/ README.md",
    "sed -i -e s/a/b/ README.md",
    "echo x > app/new/a.ts",
    "cat > shared/x.ts <<'E'\nx\nE",
    "git mv README.md b.md",
    "git rebase topic",
    "git switch -c topic; git checkout main; rm README.md",
  ])("rule 1 refuses %s while on main, as it does an edit", (c) => {
    expect(bash(c, "main")).toMatch(/Rule 1/);
    if (!c.includes("checkout main")) expect(bash(c)).toBeUndefined();
  });

  it.each([
    "sed -i s/a/b/ /tmp/x",
    "echo x > /tmp/a 2>/dev/null",
    'echo x > "$DIR/a"',
    "cd ~/other && echo x > a",
    "git switch -c topic && echo x > README.md",
    "rm -rf /tmp/x",
  ])("lets %s run on main: it changes nothing there", (c) =>
    expect(bash(c, "main")).toBeUndefined(),
  );

  it("lets a file that git ignores be written on main", () => {
    const call = (command: string) =>
      refusal(
        { tool_name: "Bash", tool_input: { command } },
        () => "main",
        () => false,
        (file: string) => file === `${ROOT}.output/x`,
      );
    expect(call("rm .output/x")).toBeUndefined();
    expect(call("rm README.md")).toMatch(/Rule 1/);
  });

  it.each(["git branch -f main topic", "git branch -D main"])(
    "rule 1 refuses %s",
    (c) => expect(bash(c)).toMatch(/Rule 1/),
  );

  it.each([
    "pnpm build",
    "pnpm run build",
    "pnpm --silent build",
    "NODE_OPTIONS=--x pnpm check-qa 2>&1 | tail",
    "pnpm exec nuxt build",
    "pnpm exec playwright test",
    "pnpm test:run",
    "pnpm vitest run",
    "pnpm visual --quick",
    "sh -c 'pnpm build && pnpm test:run'",
  ])("%s runs only under the cap", (c) => {
    expect(bash(c)).toMatch(/heavy\.mjs pnpm/);
    const line = `node .claude/heavy.mjs --time 900 sh -c '${c.replaceAll("'", '"')}'`;
    expect(bash(line)).toBeUndefined();
  });

  it.each([
    "pnpm vitest run test/server/agent-guard.test.ts",
    "pnpm test:run test/server",
    "pnpm test:guards",
    "pnpm visual --help",
    "pnpm lint",
    "node .claude/heavy.mjs pnpm build",
  ])("%s needs no cap of its own", (c) => expect(bash(c)).toBeUndefined());

  it("still reads what the runner starts", () =>
    expect(bash("node .claude/heavy.mjs --cap 9 npm i")).toMatch(/Rule 2/));

  it("lets main be brought up to date, and left", () => {
    for (const c of [
      "git pull --ff-only",
      "git merge --ff-only origin/main",
      "git merge --abort",
      "git switch -c topic && git commit -m x",
    ])
      expect(bash(c, "main"), c).toBeUndefined();
  });
});

describe("the hook", () => {
  const hook = (input: string) =>
    spawnSync("node", [`${ROOT}.claude/guard.mjs`], {
      input,
      encoding: "utf8",
    });

  it("is wired to every tool it judges", () => {
    const [entry] = JSON.parse(read(".claude/settings.json")).hooks.PreToolUse;
    expect(entry.hooks[0].command).toContain(".claude/guard.mjs");
    expect(entry.matcher.split("|").sort()).toEqual([
      "Bash",
      "Edit",
      "NotebookEdit",
      "Write",
    ]);
  });

  it("refuses with the code that stops the call, also one it cannot read", () => {
    const call = (command: string) =>
      hook(JSON.stringify({ tool_name: "Bash", tool_input: { command } }));
    expect(call("npm i")).toMatchObject({ status: 2 });
    expect(call("npm i").stderr).toMatch(/Rule 2/);
    expect(call("pnpm i")).toMatchObject({ status: 0, stderr: "" });
    expect(hook("not json")).toMatchObject({ status: 2 });
  });
});

it("a command line is read as the programs it starts", () => {
  const names = (text: string) =>
    programs(text).map((p: { name: string }) => p.name);
  expect(names("a 'b; c' && d | e $(f)")).toEqual(["a", "d", "f", "e"]);
  expect(programs("a 2>&1 >out <in b")[0]).toEqual({
    name: "a",
    args: ["b"],
    files: ["out"],
  });
});
