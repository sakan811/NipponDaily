/**
 * A source file pinned by size and checksum: downloaded once to a cache, or
 * named on the command line, and refused if it is not the pinned bytes. The
 * data builds are otherwise offline and deterministic.
 */
import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

export const sha256Hex = (data) =>
  createHash("sha256").update(data).digest("hex");

/** The sha256 of the file at `path`, streamed (for files too big to read whole). */
export async function sha256Stream(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

/** Throws unless the file at `path` has the pinned checksum `pin.sha256`. */
export async function assertChecksum(path, pin) {
  const got = await sha256Stream(path);
  if (got !== pin.sha256)
    throw new Error(
      `${path}: checksum mismatch, expected ${pin.sha256}, got ${got}`,
    );
}

/** Throws unless `data` is the pinned file `what` (`{ bytes, sha256 }`). */
export function assertPinned(data, pin, what, where = what) {
  const sha = sha256Hex(data);
  if (data.length !== pin.bytes || sha !== pin.sha256)
    throw new Error(
      `${where} is not the pinned ${what} (expected ${pin.bytes} bytes and sha256 ${pin.sha256}, got ${data.length} and ${sha})`,
    );
}

/**
 * The pinned file's bytes. With `path` (a `--file` flag) that file is read;
 * otherwise `cacheFile` is downloaded from `url` if it is not there yet. Either
 * way it is checked against `pin`.
 */
export async function pinnedFile({ path, cacheFile, url, label, what, pin }) {
  let file = path;
  if (!file) {
    file = cacheFile;
    if (!existsSync(file)) {
      mkdirSync(dirname(file), { recursive: true });
      console.log(`Downloading ${label}…`);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
      const body = Buffer.from(await res.arrayBuffer());
      // Checked before it is kept, so a bad answer is asked for again.
      assertPinned(body, pin, what, url);
      writeFileSync(file, body);
    }
  }
  const data = readFileSync(file);
  assertPinned(data, pin, what, file);
  return data;
}
