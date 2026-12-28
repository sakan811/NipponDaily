import { describe, expect, it } from "vitest";
import {
  carried,
  MAX_ROUNDS,
  nextStep,
  planFor,
  recorded,
  SUFFIXES,
} from "../../../.claude/skills/pipeline/run.mjs";

type State = {
  agents: Record<string, object>;
  gate?: { hash: string; verdict: string; fails: number };
};

const suffixes = (files: string[], options = {}): string[] =>
  planFor(files, options).map((p: { suffix: string }) => p.suffix);

/** A run whose files all hold version `v`. */
const run = (files: string[], options = {}) => {
  let state: State = { agents: {} };
  let v = 1;
  const plan = () =>
    planFor(files, options).map((p: object) => ({ ...p, hash: `v${v}` }));
  return {
    edit: () => void v++,
    next: (checkOnly = false) =>
      nextStep({ plan: plan(), gate: `v${v}`, state, checkOnly }),
    record: (name: string, verdict: string, findings = "") => {
      state = recorded(state, plan(), `v${v}`, name, verdict, findings);
    },
  };
};

describe("which agents a change calls for", () => {
  it("runs the cheap source checks first and the documents last", () => {
    const due = suffixes(["app/components/WordEntry.vue"]);
    expect(due[0]).toBe("code");
    expect(due).toEqual(
      expect.arrayContaining(["feature", "ux", "viewport", "visual", "gifs"]),
    );
    expect(suffixes(["shared/seasons.ts"])).toEqual(
      expect.arrayContaining(["theme", "visual"]),
    );
    expect(due.indexOf("docs")).toBeGreaterThan(due.indexOf("visual"));
    expect(due).not.toContain("security");
  });

  it("opens no browser for docs or data", () => {
    for (const file of ["app/pages/docs/words.vue", "data/words/n5/1.json"])
      for (const heavy of ["viewport", "visual", "perf", "security"])
        expect(suffixes([file]), file).not.toContain(heavy);
    expect(suffixes(["data/words/n5/1.json"])).toContain("data");
  });

  it("sends agent and CI files to the repo checker", () => {
    for (const note of [
      ".claude/README.md",
      "AGENTS.md",
      "data/CLAUDE.md",
      "data/AGENTS.md",
      "shared/CLAUDE.md",
    ])
      expect(suffixes([note]), note).toEqual(["repo"]);
    expect(suffixes([".github/workflows/x.yml"])).toContain("repo");
  });

  it("takes the flags", () => {
    const file = ["app/pages/docs/words.vue"];
    expect(suffixes(file, { release: true })).toEqual(
      expect.arrayContaining(["bugs", "security", "vercel", "repo"]),
    );
    expect(suffixes(file, { all: true })).toEqual(SUFFIXES);
    expect(suffixes(file, { with: ["gifs"] })).toContain("gifs");
    expect(suffixes(file, { only: ["ux"] })).toEqual(["ux"]);
    expect(() => suffixes(file, { with: ["nope"] })).toThrow(/No agent/);
  });
});

describe("the loop", () => {
  const files = [".gitignore"]; // repo, then docs

  it("ends when every check and the gate pass", () => {
    const r = run(files);
    expect(r.next()).toMatchObject({ do: "check", suffix: "repo" });
    r.record("check-repo", "pass");
    expect(r.next()).toMatchObject({ do: "check", suffix: "docs" });
    r.record("check-docs", "pass");
    expect(r.next()).toEqual({ do: "gate" });
    r.record("gate", "pass");
    expect(r.next()).toEqual({ do: "done" });
  });

  it("checks again after a fix, and after any later edit", () => {
    const r = run(files);
    r.record("check-repo", "fail", "- x");
    expect(r.next()).toMatchObject({ do: "fix", suffix: "repo" });
    r.edit();
    r.record("fix-repo", "done");
    expect(r.next()).toMatchObject({ do: "check", suffix: "repo" });
    r.record("check-repo", "pass");
    r.record("check-docs", "pass");
    r.record("gate", "pass");
    r.edit();
    expect(r.next()).toMatchObject({ do: "check", suffix: "repo" });
  });

  it("gives a finding to a person once its rounds are used", () => {
    const r = run(files);
    r.record("check-repo", "fail", "- x");
    for (let i = 0; i < MAX_ROUNDS; i++) {
      expect(r.next()).toMatchObject({ do: "fix", suffix: "repo" });
      r.edit();
      r.record("fix-repo", "done");
      r.record("check-repo", "fail", "- x");
    }
    r.record("check-docs", "pass");
    r.record("gate", "pass");
    expect(r.next()).toMatchObject({ do: "human", left: [{ suffix: "repo" }] });
  });

  it("does not run a fixer again that changed nothing", () => {
    const r = run(files);
    r.record("check-repo", "fail", "- x");
    r.record("fix-repo", "done");
    expect(r.next()).toMatchObject({ do: "check", suffix: "docs" });
  });

  it("judges again after a fix outside the checker's own files", () => {
    let state: State = { agents: {} };
    const plan = [{ suffix: "feature", stage: "behaviour", hash: "own" }];
    state = recorded(state, plan, "before", "check-feature", "fail", "- x");
    state = recorded(state, plan, "after", "fix-feature", "done");
    expect(
      nextStep({ plan, gate: "after", state, checkOnly: false }),
    ).toMatchObject({ do: "check", suffix: "feature" });
  });

  it("carries a failure into the next run, with no new rounds while unchanged", () => {
    const last = {
      scope: "a",
      agents: {
        docs: { verdict: "pass", hash: "a", rounds: 2 },
        bugs: { verdict: "fail", hash: "a", rounds: 2, findings: "- x" },
      },
    };
    const same = carried(last, "a");
    expect(same.failed).toEqual(["bugs"]);
    expect(same.agents.bugs).toEqual(last.agents.bugs);
    expect(same.agents.docs).toMatchObject({ verdict: "pass", rounds: 0 });
    // Starting twice in a row changes nothing either.
    expect(carried(same, "a").agents.bugs).toEqual(last.agents.bugs);
    // A person changed something since: judge it again.
    expect(carried(last, "b").agents.bugs).toEqual({ findings: "- x" });
  });

  it("sees that a fixer changed nothing, though another did before it", () => {
    const plan = ["code", "data"].map((suffix) => ({
      suffix,
      stage: "source",
      hash: suffix,
    }));
    let state: State = { agents: {} };
    const record = (scope: string, name: string, verdict: string) => {
      state = recorded(state, plan, scope, name, verdict, "- x");
    };
    record("1", "check-code", "fail");
    record("1", "check-data", "fail");
    record("2", "fix-code", "done");
    record("2", "fix-data", "done");
    record("2", "check-code", "pass");
    record("2", "gate", "pass");
    expect(
      nextStep({ plan, gate: "2", state, checkOnly: false }),
    ).toMatchObject({ do: "human", left: [{ suffix: "data" }] });
  });

  it("refuses a verdict on files that changed while the checker ran", () => {
    const plan = (hash: string) => [{ suffix: "code", stage: "source", hash }];
    const asked = { agents: {}, asked: { suffix: "code", hash: "a" } };
    const record = (hash: string, name = "check-code", verdict = "pass") =>
      recorded(asked, plan(hash), hash, name, verdict);
    expect(() => record("b")).toThrow(/changed while it ran/);
    expect(record("a").agents.code).toMatchObject({ verdict: "pass" });
    // A fixer is there to change them.
    expect(() => record("b", "fix-code", "done")).not.toThrow();
  });

  it("takes only a verdict that fits what ran", () => {
    const r = run(files);
    expect(() => r.record("gate", "done")).toThrow(/pass or fail/);
    expect(() => r.record("check-repo", "done")).toThrow(/pass or fail/);
    expect(() => r.record("fix-repo", "pass")).toThrow(/as done/);
  });

  it("asks for a repair when the gate fails, a bounded number of times", () => {
    const r = run(files);
    for (let i = 0; i <= MAX_ROUNDS; i++) {
      r.record("check-repo", "pass");
      r.record("check-docs", "pass");
      expect(r.next()).toEqual({ do: "gate" });
      r.record("gate", "fail");
      if (i < MAX_ROUNDS) {
        expect(r.next()).toEqual({ do: "repair" });
        r.edit();
      }
    }
    expect(r.next()).toMatchObject({ do: "human", gate: true });
  });

  it("only lists findings when asked only to check", () => {
    const r = run(files);
    r.record("check-repo", "fail", "- x");
    r.record("check-docs", "pass");
    expect(r.next(true)).toMatchObject({
      do: "triage",
      left: [{ suffix: "repo" }],
    });
  });

  it("refuses a result for an agent that is not in the run", () => {
    expect(() => run(files).record("check-ux", "pass")).toThrow(/not in this/);
  });
});
