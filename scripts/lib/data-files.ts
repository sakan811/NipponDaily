/**
 * A Nitro build plugin that ships the server's data as files it reads, not as
 * code. Bundled the ordinary way, every entry becomes JavaScript: the server
 * then keeps the source text of the whole catalogue in memory beside the
 * objects made from it, and the share-image font as a base64 string. Emitted
 * beside the bundle and read once, only the parsed data stays.
 *
 * It covers `data/**.json` and the fonts in `server/assets/`, wherever the
 * server imports them, so the modules that do (shared/words.ts, shared/kanji.ts)
 * keep their plain imports and run unchanged in tests. The files land in the
 * server's own output directory (`.output/server/`), never in the public one,
 * so an upcoming word stays as unreachable as it was in the bundle.
 *
 * Production only: the dev server watches the sources and keeps Nitro's own
 * loading.
 */
import { readFileSync } from "node:fs";
import { posix, relative, sep } from "node:path";

/** What Rollup gives the hooks that the plugin uses. */
interface PluginContext {
  meta: { watchMode?: boolean };
  resolve(
    source: string,
    importer: string | undefined,
    options: object,
  ): Promise<{ id: string } | null>;
  emitFile(file: {
    type: "asset";
    fileName: string;
    source: string | Uint8Array;
  }): string;
}

const DATA = /^data\/.+\.json$/;
const FONT = /^server\/assets\/.+\.(?:ttf|woff2?)$/;

/** Marks a module this plugin loads. The suffix keeps Nitro's JSON plugin,
 *  which goes by the extension, from parsing the code as JSON. */
const PREFIX = "\0data-file:";
const SUFFIX = "?file";

/** Stands for a file's URL until the chunk that reads it has a name. */
const urlToken = (file: string) => `__DATA_FILE_URL__(${JSON.stringify(file)})`;
const URL_TOKEN = /__DATA_FILE_URL__\(("(?:[^"\\]|\\.)+")\)/g;

export function dataFiles(rootDir: string) {
  /** The file's path from the repo root, when it is one to ship. */
  const shipped = (id: string): string | undefined => {
    const file = relative(rootDir, id).split(sep).join("/");
    return DATA.test(file) || FONT.test(file) ? file : undefined;
  };

  return {
    name: "data-files",

    async resolveId(
      this: PluginContext,
      source: string,
      importer: string | undefined,
      options: object,
    ) {
      if (this.meta.watchMode) return;
      // Nitro names a server asset "raw:<path>".
      const path = source.replace(/^raw:/, "");
      if (!/\.(?:json|ttf|woff2?)$/.test(path)) return;
      const resolved = await this.resolve(path, importer, {
        ...options,
        skipSelf: true,
      });
      if (resolved && shipped(resolved.id))
        return PREFIX + resolved.id + SUFFIX;
    },

    load(this: PluginContext, id: string) {
      if (!id.startsWith(PREFIX)) return;
      const path = id.slice(PREFIX.length, -SUFFIX.length);
      const file = shipped(path)!;
      const bytes = readFileSync(path);
      const isJson = DATA.test(file);
      this.emitFile({
        type: "asset",
        fileName: file,
        source: isJson
          ? JSON.stringify(JSON.parse(bytes.toString("utf8")))
          : bytes,
      });
      const url = urlToken(file);
      return [
        `import { readFileSync } from "node:fs";`,
        isJson
          ? `export default JSON.parse(readFileSync(${url}, "utf8"));`
          : `export default readFileSync(${url});`,
      ].join("\n");
    },

    renderChunk(code: string, chunk: { fileName: string }) {
      if (!code.includes("__DATA_FILE_URL__")) return;
      const from = posix.dirname(chunk.fileName);
      return {
        // `_import_meta_url_` is Nitro's name for the chunk's real
        // `import.meta.url`; spelled out, Nitro would swap in the entry's.
        code: code.replace(
          URL_TOKEN,
          (_, file: string) =>
            `new URL(${JSON.stringify(posix.relative(from, JSON.parse(file)))}, _import_meta_url_)`,
        ),
        map: null,
      };
    },
  };
}
