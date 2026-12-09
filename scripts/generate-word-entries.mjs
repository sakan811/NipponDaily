/**
 * Generates data/words/YYYY-MM.json from data/word-plan/YYYY-MM.json
 * (`pnpm data:words`).
 *
 * The plan holds the ONLY hand-written text — per day: the date, the word and
 * its one-line headline. Everything else (reading, meaning, level, part of
 * speech, layer, processes, morphemes, the Wiktionary lines, the dump they came from,
 * the example sentences, the pitch accent) is derived from the committed sources by scripts/lib/word-entry.mjs. Output is
 * deterministic; test/content/word-generation.test.ts re-runs this in CI.
 *
 *   node scripts/generate-word-entries.mjs            write every month
 *   node scripts/generate-word-entries.mjs --check    fail if a file would change
 *   node scripts/generate-word-entries.mjs --keep-going   write the months that built, list the failures
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, args } from "./lib/cli.mjs";
import { buildEntry } from "./lib/word-entry.mjs";
import { poolKanji, poolVocab } from "./lib/pool-words.mjs";
import { loadEtymologySnapshot } from "./lib/etymology-snapshot.mjs";
import { loadSentenceSnapshot } from "./lib/sentence-snapshot.mjs";
import { posCodes } from "../shared/stored-words.ts";

export function loadContext(root = ROOT) {
  const vocab = poolVocab(root);
  const kanji = poolKanji(root);
  const snapshot = loadEtymologySnapshot(root);
  const sentences = loadSentenceSnapshot(root);
  const pitchFile = join(root, "data/reference/pitch.json");
  const pitch = existsSync(pitchFile)
    ? JSON.parse(readFileSync(pitchFile, "utf8"))
    : { entries: {} };
  const posFile = JSON.parse(
    readFileSync(join(root, "data/reference/pos.json"), "utf8"),
  );
  return {
    vocab: (term) => vocab.filter((v) => v.term === term),
    posCodes: posCodes(posFile.pos),
    kanji,
    snapshot,
    sentences,
    pitch,
  };
}

// A JSON array with one compact entry per line, so a diff shows the entries
// that changed (JSON.parse reads it back the same way).
export function monthText(entries) {
  if (entries.length === 0) return "[]\n";
  return (
    "[\n" + entries.map((e) => "  " + JSON.stringify(e)).join(",\n") + "\n]\n"
  );
}

export function generateAll(root = ROOT) {
  const ctx = loadContext(root);
  const planDir = join(root, "data/word-plan");
  const months = {};
  const failures = [];
  const failedMonths = [];
  for (const file of readdirSync(planDir)
    .filter((f) => f.endsWith(".json"))
    .sort()) {
    const out = [];
    const before = failures.length;
    for (const plan of JSON.parse(readFileSync(join(planDir, file), "utf8"))) {
      try {
        out.push(buildEntry(plan, ctx));
      } catch (e) {
        failures.push(`${plan.date} ${plan.term}: ${e.message}`);
      }
    }
    months[file] = out;
    if (failures.length > before) failedMonths.push(file);
  }
  return { months, failures, failedMonths };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { months, failures, failedMonths } = generateAll();
  for (const f of failures) console.error(`FAIL ${f}`);
  if (failures.length && !args.includes("--keep-going")) {
    console.error(
      `${failures.length} entr${failures.length === 1 ? "y" : "ies"} could not be built; nothing written`,
    );
    process.exit(1);
  }
  let changed = 0;
  for (const [file, entries] of Object.entries(months)) {
    // A month with a failed day would lose that day: leave its file as it is.
    if (failedMonths.includes(file)) continue;
    const out = join(ROOT, "data/words", file);
    const next = monthText(entries);
    const prev = existsSync(out) ? readFileSync(out, "utf8") : "";
    if (args.includes("--check")) {
      if (prev !== next) {
        console.error(`${file} is out of date — run pnpm data:words`);
        changed++;
      }
    } else {
      writeFileSync(out, next);
    }
  }
  const built = Object.entries(months).filter(
    ([file]) => !failedMonths.includes(file),
  );
  console.log(
    `${args.includes("--check") ? "Checked" : "Wrote"} ${built.length} months, ${built.flatMap(([, e]) => e).length} entries`,
  );
  if (failedMonths.length) {
    console.error(`Not written (a day failed): ${failedMonths.join(", ")}`);
    process.exit(1);
  }
  if (args.includes("--check") && changed) process.exit(1);
}
