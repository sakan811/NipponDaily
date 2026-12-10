/**
 * Builds the Japanese web fonts (`pnpm assets:web-fonts`): Zen Old Mincho
 * (400, 700) and Noto Serif JP (400, 700), each cut down to the characters the
 * app can show and split into a few frequency-ordered chunks, so a page
 * downloads the common chunk and, for a rare kanji, one more. The upstream
 * faces are 5 to 13 MB; @fontsource's own unicode-range slices come to some
 * 480 rules and 170 KB of render-blocking CSS, almost none of it for a
 * character the app has.
 *
 *   app/assets/fonts/<face>-<n>.woff2   the chunks (generated)
 *   app/assets/css/web-fonts.css        their @font-face rules (generated)
 *   app/assets/fonts/chunks.json        which characters each chunk holds (append-only)
 *   app/assets/fonts/OFL-*.txt          the licences (copied from @fontsource)
 *
 * Characters: every non-ASCII character in the app, the shared modules, the
 * entries and the reference data, plus printable ASCII. A new word with a
 * character the chunks lack fails `test/server/web-fonts.test.ts` (and
 * `--check`) until this is run again. Text typed by a visitor that falls
 * outside the set uses the next face in the stack, as any unlisted glyph does.
 *
 * The layout is append-only: `chunks.json` is the committed list of which
 * characters each chunk holds, and a run keeps every existing chunk as it is
 * (same index, same file name, same bytes, so a returning visitor's cached
 * chunk stays valid and git sees no change). Characters that are new form new
 * chunks at the end; existing files are never recut. `--reseed` discards the
 * layout and cuts everything again in use order (an occasional tidy-up that
 * invalidates every cached chunk).
 *
 * The upstream fonts are pinned by checksum (`scripts/lib/pinned-file.mjs`) and
 * cached under `.cache/fonts/` (git-ignored); only the chunks are committed.
 *
 *   node scripts/build-web-fonts.mjs [--check | --reseed]
 *   node scripts/build-web-fonts.mjs [--zen-400 <path>] [--zen-700 <path>] [--noto <path>]
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import { OG_FONT } from "./build-og-font.mjs";
import { pinnedFile } from "./lib/pinned-file.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FONT_DIR = "app/assets/fonts";
const CSS_OUT = "app/assets/css/web-fonts.css";
const MANIFEST = `${FONT_DIR}/chunks.json`;

/** Characters per chunk after the first, which holds everything but kanji. */
const CHUNK = 64;

/** How much more a character in the app's own text counts than one in the data. */
const CODE_WEIGHT = 20;

const GOOGLE = "https://raw.githubusercontent.com/google/fonts";
export const SOURCES = {
  "zen-old-mincho-400": {
    family: "Zen Old Mincho",
    weight: 400,
    flag: "--zen-400",
    file: "ZenOldMincho-Regular.ttf",
    url: `${GOOGLE}/dac28ca2a883c27a817104b72bfa8d5e7e973954/ofl/zenoldmincho/ZenOldMincho-Regular.ttf`,
    pin: {
      bytes: 5442512,
      sha256:
        "4c051a78a21c4e8e9dccf1c754776d33f356b8cc6ef95d9b64761b9bae814b84",
    },
    licence: "@fontsource/zen-old-mincho",
  },
  "zen-old-mincho-700": {
    family: "Zen Old Mincho",
    weight: 700,
    flag: "--zen-700",
    file: OG_FONT.file,
    url: OG_FONT.url,
    pin: { bytes: OG_FONT.bytes, sha256: OG_FONT.sha256 },
    licence: "@fontsource/zen-old-mincho",
  },
  // One variable font serves both weights (an instance is cut per weight).
  "noto-serif-jp-400": {
    family: "Noto Serif JP",
    weight: 400,
    flag: "--noto",
    file: "NotoSerifJP[wght].ttf",
    url: `${GOOGLE}/main/ofl/notoserifjp/NotoSerifJP%5Bwght%5D.ttf`,
    pin: {
      bytes: 13574352,
      sha256:
        "2fd527ba12b6a44ec30d796d633360da0aeba6c5d4af1304ce12bb4dc15a7dfc",
    },
    licence: "@fontsource/noto-serif-jp",
  },
  "noto-serif-jp-700": {
    family: "Noto Serif JP",
    weight: 700,
    flag: "--noto",
    file: "NotoSerifJP[wght].ttf",
    url: `${GOOGLE}/main/ofl/notoserifjp/NotoSerifJP%5Bwght%5D.ttf`,
    pin: {
      bytes: 13574352,
      sha256:
        "2fd527ba12b6a44ec30d796d633360da0aeba6c5d4af1304ce12bb4dc15a7dfc",
    },
    licence: "@fontsource/noto-serif-jp",
  },
};

const CODE_DIRS = ["app", "shared", "server"];
const DATA_DIRS = ["data/words", "data/reference"];
const SOURCE_FILE = /\.(vue|ts|json|mjs|css|md)$/;

const walk = (dir, visit) => {
  for (const name of readdirSync(dir).sort()) {
    if (name === "fonts" && dir.endsWith("assets")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, visit);
    else if (SOURCE_FILE.test(name)) visit(path);
  }
};

const isKanji = (cp) =>
  (cp >= 0x3400 && cp <= 0x4dbf) ||
  (cp >= 0x4e00 && cp <= 0x9fff) ||
  (cp >= 0xf900 && cp <= 0xfaff) ||
  (cp >= 0x20000 && cp <= 0x2fa1f);

/** Where a character that is not a kanji goes: Latin and punctuation, kana and
 * CJK marks, or the rest (symbols a page rarely has). */
const group = (cp) =>
  cp < 0x370 || (cp >= 0x2000 && cp <= 0x206f)
    ? 0
    : (cp >= 0x3000 && cp <= 0x31ff) || (cp >= 0xff00 && cp <= 0xffef)
      ? 1
      : 2;

// Emoji-presentation characters render from the OS emoji font, not from
// Japanese serif faces; cutting an emoji-only chunk leaves a zero-length
// `glyf` table that Firefox's OTS sanitizer rejects.
const EMOJI_PRESENTATION = /\p{Emoji_Presentation}/u;
const printable = (cp, ch) =>
  cp >= 0x20 && !(cp >= 0x7f && cp <= 0x9f) && !EMOJI_PRESENTATION.test(ch);

/** How often each printable character occurs in the corpus (the app's own text counts more). */
export function corpusUses(root = ROOT) {
  const uses = new Map();
  const count = (dirs, weight) => {
    for (const dir of dirs)
      walk(join(root, dir), (p) => {
        for (const c of readFileSync(p, "utf8")) {
          const cp = c.codePointAt(0);
          if (printable(cp, c)) uses.set(cp, (uses.get(cp) ?? 0) + weight);
        }
      });
  };
  count(CODE_DIRS, CODE_WEIGHT);
  count(DATA_DIRS, 1);
  for (let cp = 0x20; cp < 0x7f; cp++) uses.set(cp, uses.get(cp) ?? 1);
  return uses;
}

const byCode = (a, b) => a - b;

/**
 * The first layout, a seed: Latin and punctuation, kana and CJK marks, and the
 * other non-kanji characters; then the kanji, most used first (the app's own
 * text counts more than the data), so a page needs the first chunk and, for a
 * rare kanji, one more. Chunks are arrays of code points.
 */
export function seedChunks(uses) {
  const groups = [[], [], []];
  const kanji = [];
  for (const cp of uses.keys())
    if (isKanji(cp)) kanji.push(cp);
    else groups[group(cp)].push(cp);
  kanji.sort((a, b) => uses.get(b) - uses.get(a) || a - b);
  const chunks = groups.filter((g) => g.length).map((g) => g.sort(byCode));
  for (let i = 0; i < kanji.length; i += CHUNK)
    chunks.push(kanji.slice(i, i + CHUNK).sort(byCode));
  return chunks;
}

/**
 * The layout after a change to the corpus, append-only: every chunk in
 * `existing` stays as it is (same index, same characters, so the same file
 * name and the same bytes, and a returning visitor's cached chunk stays
 * valid); characters not in any of them form new chunks at the end. With no
 * `existing` it is the seed.
 */
export function planChunks(uses, existing) {
  if (!existing.length) return seedChunks(uses);
  const known = new Set(existing.flat());
  const added = [...uses.keys()].filter((cp) => !known.has(cp));
  added.sort((a, b) => uses.get(b) - uses.get(a) || a - b);
  const chunks = existing.map((c) => [...c]);
  for (let i = 0; i < added.length; i += CHUNK)
    chunks.push(added.slice(i, i + CHUNK).sort(byCode));
  return chunks;
}

/** The committed layout (`chunks.json`), as arrays of code points. */
export function committedChunks(root = ROOT) {
  const path = join(root, MANIFEST);
  return existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8")).chunks.map((s) =>
        [...s].map((c) => c.codePointAt(0)),
      )
    : [];
}

const text = (cps) => String.fromCodePoint(...cps);

const ranges = (cps) => {
  const out = [];
  for (const cp of cps) {
    const last = out[out.length - 1];
    if (last && cp === last[1] + 1) last[1] = cp;
    else out.push([cp, cp]);
  }
  return out
    .map(([a, b]) =>
      a === b ? `U+${a.toString(16)}` : `U+${a.toString(16)}-${b.toString(16)}`,
    )
    .join(",");
};

/** A chunk's file name: its face and its index, which never changes. */
export const chunkFile = (face, i) => `${face}-${i}.woff2`;

/** The @font-face rules for a layout, face by face, chunk by chunk. */
export function fontFaceCss(chunks) {
  const css = [
    "/* Generated by scripts/build-web-fonts.mjs (pnpm assets:web-fonts): do not edit. */",
  ];
  for (const [face, s] of Object.entries(SOURCES))
    for (const [i, cps] of chunks.entries())
      css.push(
        `@font-face {\n  font-family: "${s.family}";\n  font-style: normal;\n  font-weight: ${s.weight};\n  font-display: swap;\n  src: url("../fonts/${chunkFile(face, i)}") format("woff2");\n  unicode-range: ${ranges(cps)};\n}`,
      );
  return css.join("\n\n") + "\n";
}

/** The characters the corpus has that no committed chunk was cut for. */
export function missingCharacters(root = ROOT) {
  const known = new Set(committedChunks(root).flat());
  return [...corpusUses(root).keys()]
    .filter((cp) => !known.has(cp))
    .map((cp) => String.fromCodePoint(cp));
}

const flag = (name) => {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : resolve(process.argv[i + 1]);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const missing = missingCharacters();
    if (missing.length) {
      console.error(
        `Web fonts lack ${missing.length} character(s): ${missing.slice(0, 40).join("")}. Run pnpm assets:web-fonts.`,
      );
      process.exit(1);
    }
    console.log("Web fonts cover every character of the app and the data.");
    process.exit(0);
  }

  const reseed = process.argv.includes("--reseed");
  const chunks = planChunks(corpusUses(), reseed ? [] : committedChunks());
  const fontDir = join(ROOT, FONT_DIR);
  mkdirSync(fontDir, { recursive: true });
  if (reseed)
    for (const f of readdirSync(fontDir))
      if (f.endsWith(".woff2")) rmSync(join(fontDir, f));

  const sources = new Map();
  let written = 0;
  for (const [face, s] of Object.entries(SOURCES)) {
    for (const [i, cps] of chunks.entries()) {
      const file = join(fontDir, chunkFile(face, i));
      if (existsSync(file)) continue; // a chunk never changes once cut
      if (!sources.has(s.file))
        sources.set(
          s.file,
          await pinnedFile({
            path: flag(s.flag),
            cacheFile: join(ROOT, ".cache/fonts", s.file),
            url: s.url,
            label: s.file,
            what: s.file,
            pin: s.pin,
          }),
        );
      const out = await subsetFont(sources.get(s.file), text(cps), {
        targetFormat: "woff2",
        // Without it the subset also keeps every alternate glyph a layout
        // feature could reach (vertical forms, variants): 3x the size for a
        // page that sets none of them.
        noLayoutClosure: true,
        ...(s.file.includes("[wght]")
          ? { variationAxes: { wght: s.weight } }
          : {}),
      });
      writeFileSync(file, out);
      written++;
    }
    copyFileSync(
      join(ROOT, "node_modules", s.licence, "LICENSE"),
      join(fontDir, `OFL-${s.licence.split("/")[1]}.txt`),
    );
  }
  writeFileSync(join(ROOT, CSS_OUT), fontFaceCss(chunks));
  writeFileSync(
    join(ROOT, MANIFEST),
    `{\n  "chunks": [\n${chunks.map((c) => "    " + JSON.stringify(text(c))).join(",\n")}\n  ]\n}\n`,
  );
  console.log(
    `${chunks.length} chunks per face; cut ${written} new file(s); ${CSS_OUT}`,
  );
}
