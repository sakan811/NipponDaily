import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { dataFiles } from "../../../scripts/lib/data-files";

let root: string;
const at = (file: string) => join(root, file);

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "data-files-"));
  for (const [file, text] of [
    ["data/words/2026-01.json", '[\n  { "term": "空" }\n]\n'],
    ["server/assets/og/face.ttf", "font"],
    ["package.json", "{}"],
  ] as const) {
    mkdirSync(dirname(at(file)), { recursive: true });
    writeFileSync(at(file), text);
  }
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** Runs the hooks on one import, as Rollup does. */
async function ship(source: string, { watchMode = false } = {}) {
  const plugin = dataFiles(root);
  const emitFile = vi.fn(() => "ref");
  const context = {
    meta: { watchMode },
    resolve: async (path: string) => ({ id: at(path) }),
    emitFile,
  };
  const id = await plugin.resolveId.call(context, source, undefined, {});
  if (!id) return;
  const code = plugin.load.call(context, id)!;
  const chunk = plugin.renderChunk(code, {
    fileName: "chunks/nitro/nitro.mjs",
  })!;
  return { emitFile, code: chunk.code };
}

describe("dataFiles", () => {
  it("ships a data file beside the server and reads it, not its contents", async () => {
    const out = (await ship("data/words/2026-01.json"))!;

    expect(out.emitFile).toHaveBeenCalledWith({
      type: "asset",
      fileName: "data/words/2026-01.json",
      source: '[{"term":"空"}]',
    });
    expect(out.code).toContain(
      'JSON.parse(readFileSync(new URL("../../data/words/2026-01.json", _import_meta_url_), "utf8"))',
    );
    expect(out.code).not.toContain("空");
  });

  it("ships a server font as bytes", async () => {
    const out = (await ship("raw:server/assets/og/face.ttf"))!;

    expect(out.emitFile).toHaveBeenCalledWith({
      type: "asset",
      fileName: "server/assets/og/face.ttf",
      source: Buffer.from("font"),
    });
    expect(out.code).not.toContain("JSON.parse");
  });

  it("leaves every other import, and the dev server, alone", async () => {
    expect(await ship("package.json")).toBeUndefined();
    expect(await ship("./module.ts")).toBeUndefined();
    expect(
      await ship("data/words/2026-01.json", { watchMode: true }),
    ).toBeUndefined();
  });
});
