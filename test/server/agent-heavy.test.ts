import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { ROOT } from "../helpers/repo";
import { family, options, workers } from "../../.claude/heavy.mjs";

/** The runner that lets a heavy job die instead of the machine. */

// Each test has a lock of its own: a real heavy job may run these very tests.
const dirs: string[] = [];
function runner() {
  const dir = mkdtempSync(join(tmpdir(), "heavy-test-"));
  dirs.push(dir);
  const env = { ...process.env, TMPDIR: dir, HEAVY_JOB: "" };
  const start = (...args: string[]) =>
    spawn("node", [`${ROOT}.claude/heavy.mjs`, ...args], { env });
  const heavy = async (...args: string[]) => {
    const job = start(...args);
    let stdout = "";
    let stderr = "";
    job.stdout.on("data", (chunk) => (stdout += chunk));
    job.stderr.on("data", (chunk) => (stderr += chunk));
    const [status] = await once(job, "close");
    return { status, stdout, stderr };
  };
  return { dir, start, heavy };
}
const HOLD = "setTimeout(() => {}, 20000)";

afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe.concurrent("the heavy job runner", () => {
  it("reads its own options and leaves the command its own", () => {
    expect(options(["--cap", "9", "pnpm", "x", "--time", "1"])).toMatchObject({
      cap: 9,
      command: ["pnpm", "x", "--time", "1"],
    });
    expect(() => options(["--cap", "lots", "x"])).toThrow(/number/);
  });

  it("gives the tests as many workers as the cap and the cores hold", () => {
    expect(workers(4200, 10)).toBe(6);
    expect(workers(99999, 10)).toBe(9);
    expect(workers(100, 1)).toBe(1);
  });

  it("adds up a process, its descendants and its group", () => {
    const rows = "1 0 1 9999\n 5 1 5 1024\n 7 6 7 1024\n6 5 5 1024\n8 1 5 1024";
    expect(family(rows, 5)).toEqual({ ids: [5, 6, 8, 7], mb: 4 });
  });

  it("hands on the output and the exit code, and leaves no lock", async () => {
    const { dir, heavy } = runner();
    const job = await heavy("node", "-e", "console.log('hi'); process.exit(3)");
    expect(job).toMatchObject({ status: 3, stdout: "hi\n" });
    expect(job.stderr).toMatch(/exit 3/);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("starts a launcher without a `#!` line, and keeps its arguments", async () => {
    const { dir, heavy } = runner();
    const file = join(dir, "launcher");
    writeFileSync(file, "printf '%s,' \"$@\"\n", { mode: 0o755 });
    const job = await heavy(file, "a b", "$HOME", "*");
    expect(job).toMatchObject({ status: 0, stdout: "a b,$HOME,*," });
    expect((await heavy("no-such-program")).status).toBe(127);
  });

  it("stops a job at its cap, also when a child of it holds the memory", async () => {
    const { heavy } = runner();
    const grow = `const a = []; setInterval(() => a.push(Buffer.alloc(3e7, 1)), 50)`;
    const job = await heavy(
      "--cap",
      "300",
      "sh",
      "-c",
      `node -e '${grow}'; true`,
    );
    expect(job.status).toBe(137);
    expect(job.stderr).toMatch(/over the cap of 300 MB/);
  });

  it("stops a job at its time limit", async () => {
    const { heavy } = runner();
    const job = await heavy("--time", "1", "node", "-e", HOLD);
    expect(job.status).toBe(137);
    expect(job.stderr).toMatch(/over the limit of 1 s/);
  });

  it("runs one at a time, and says which one runs", async () => {
    const { start, heavy } = runner();
    const first = start("node", "-e", HOLD);
    try {
      await expect
        .poll(async () => (await heavy("--free")).stdout, { timeout: 10000 })
        .toContain("running (pid");
      const second = await heavy("node", "-e", "1");
      expect(second.status).toBe(1);
      expect(second.stderr).toMatch(/One at a time/);
    } finally {
      first.kill("SIGTERM");
      await once(first, "exit");
    }
    expect((await heavy("node", "-e", "1")).status).toBe(0);
  });
});
