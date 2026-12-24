/**
 * The single pin for elzup/jlpt-word-list's per-level CSVs, shared by
 * scripts/build-n5-reference.mjs (N5's committed dictionary-evidence
 * snapshot, checked in test/content/) and scripts/build-jlpt-reference.mjs
 * (N4-N1's evidence snapshots). Importing the same pin from both means they
 * always read the exact same bytes.
 *
 * One repo, one commit, five files — n3.csv, n2.csv and n1.csv don't carry a
 * reliable per-row "JLPT_N3"/"JLPT_N2" tag the way n5.csv/n4.csv do (they
 * use old pre-2010 level tags instead, inconsistently), so every level here
 * is identified by which file it came from, not by a tag inside it — see
 * parseJlptCsv in scripts/lib/word-list.mjs.
 *
 * Bump a commit deliberately, then re-run
 * `pnpm data:reference`/`pnpm data:reference:jlpt` together and review the
 * diffs.
 */
import { assertPinned } from "./lib/pinned-file.mjs";

const REPO = "elzup/jlpt-word-list";
const COMMIT = "13aa3c54b27115be72d8a62cd4071077c68d2171";
const source = (file, bytes, sha256) => ({
  repo: REPO,
  commit: COMMIT,
  path: `src/${file}`,
  pin: { bytes, sha256 },
});

export const WORD_LIST_SOURCES = {
  N1: source(
    "n1.csv",
    161334,
    "bea8e456d4719bed019e642f24aa249564f9dbf551dc04b267d317c772daf780",
  ),
  N5: source(
    "n5.csv",
    55931,
    "8863a96442adeadfa3510edb84bd60b158ed6b3839172b93cab2ceb026e5ef8a",
  ),
  N4: source(
    "n4.csv",
    42190,
    "10377b5d9a0289991b79532deb30cbe70892a2251cd013a21d62ca2a75cf5c76",
  ),
  N3: source(
    "n3.csv",
    143457,
    "5828232b852f8d43e7d5ee09e9d8c218ed8e315ccbb425cd4d9205c77f5be6e3",
  ),
  N2: source(
    "n2.csv",
    102601,
    "6b804f6d0365646740d979cc1ff6890dd85ea35833cf1a5ccfac415e79d6891b",
  ),
};

export function wordListUrl(level) {
  const { repo, commit, path } = WORD_LIST_SOURCES[level];
  return `https://raw.githubusercontent.com/${repo}/${commit}/${path}`;
}

/** A level's CSV at the pinned commit, checked against its pin, as text. */
export async function fetchWordListText(level) {
  const url = wordListUrl(level);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  const { path, pin } = WORD_LIST_SOURCES[level];
  assertPinned(body, pin, path, url);
  return body.toString("utf8");
}
