/**
 * Visual and playtest sweep of the built app, in one fast Chromium run.
 *
 *   pnpm visual                 every page x phone/desktop/narrow x light/dark
 *   pnpm visual --quick         the key pages, one look per size, plus the playtests
 *   pnpm visual --no-flows      the page sweep alone; --only TEXT narrows pages or flows
 *   pnpm visual --full          adds a tablet and every season
 *   pnpm visual --compare DIR   also diff the screenshots against an earlier run
 *
 * What it does, per page and look: loads it, waits for hydration, saves a
 * screenshot, and runs the checks in `scripts/lib/visual-audit.mjs` (overflow,
 * a stacked header, overlapping or unnamed controls, contrast, touch size,
 * focus rings, layout shift, console errors, failed or external requests).
 * Then it plays the scripted flows in `scripts/lib/visual-flows.mjs` (navigation,
 * search, season and colour pickers, music, 404s, a failed API) at a desktop
 * and a phone size. Finally it writes `report.md`, `report.json` and contact
 * sheets (many pages per image) so a reviewer, human or agent, can look at the
 * whole app in a few images. The exit code is 1 when anything is an error.
 *
 * Output goes to `--out` (default: a fresh folder under the system temp
 * directory), never into the repo. The app runs on its own port with a stale
 * build rebuilt first; nothing is fetched from outside it.
 */
import { spawn, execFileSync } from "node:child_process";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir, cpus } from "node:os";
import { join, relative } from "node:path";
import { chromium } from "@playwright/test";
import { ROOT, args, flagValue } from "./lib/cli.mjs";
import { auditPage, focusAudit, shiftProbe } from "./lib/visual-audit.mjs";
import { flows, NOISY_FLOWS, sizesOf } from "./lib/visual-flows.mjs";
import { STORAGE_KEYS } from "../shared/storage-keys.ts";
import { hydrated } from "../e2e/hydrated.ts";

const has = (f) => args.includes(f);
const QUICK = has("--quick");
const FULL = has("--full");
const PORT = Number(flagValue("--port") ?? 3300);
const BASE = (flagValue("--base") ?? `http://127.0.0.1:${PORT}`).replace(
  /\/$/,
  "",
);
const OUT = flagValue("--out") ?? join(tmpdir(), `nd-visual-${Date.now()}`);
const COMPARE = flagValue("--compare");
const JOBS = Number(flagValue("--jobs") ?? cpus().length);
const ONLY = flagValue("--only"); // a substring of a route or flow name
const FULL_PAGE = has("--full-page");
/** Share of changed pixels, above which `--compare` reports a page. */
const DIFF_THRESHOLD = 0.005;

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, phone: false },
  phone: { width: 390, height: 844, phone: true },
  narrow: { width: 320, height: 568, phone: true },
  tablet: { width: 820, height: 1180, phone: true },
};
const viewportNames = QUICK
  ? ["desktop", "phone"]
  : FULL
    ? ["desktop", "tablet", "phone", "narrow"]
    : ["desktop", "phone", "narrow"];
const NO_FLOWS = has("--no-flows");
/** The looks a sweep walks: a size and a colour mode each. `--quick` takes one mode per size. */
const LOOKS = (
  QUICK
    ? [
        ["desktop", "light"],
        ["phone", "dark"],
      ]
    : viewportNames.flatMap((v) => ["light", "dark"].map((m) => [v, m]))
).filter(([v]) => viewportNames.includes(v) || QUICK);
/** The pages the narrow screen and the keyboard check are kept to (the rest repeat the same shell). */
const KEY_ROUTES = [
  "/",
  "/explore",
  "/patterns",
  "/kanji",
  "/kana",
  "/learn",
  "/parts",
  "/docs/features",
];
/** A season sweep is long, so it covers the pages whose look the season changes most. */
const SEASON_ROUTES = ["/", "/explore", "/words/2009-10-27", "/docs"];

mkdirSync(join(OUT, "shots"), { recursive: true });

// ---- the app ---------------------------------------------------------------

const newest = (dir) => {
  let t = 0;
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else t = Math.max(t, statSync(p).mtimeMs);
    }
  };
  if (existsSync(dir)) walk(dir);
  return t;
};

const ensureBuild = () => {
  if (flagValue("--base") || has("--no-build")) return;
  const built = join(ROOT, ".output/server/index.mjs");
  const source = Math.max(
    ...["app", "shared", "server", "public", "types"].map((d) =>
      newest(join(ROOT, d)),
    ),
    statSync(join(ROOT, "nuxt.config.ts")).mtimeMs,
  );
  if (existsSync(built) && statSync(built).mtimeMs >= source) return;
  console.log("The build is missing or older than the source: building…");
  execFileSync("pnpm", ["build"], { cwd: ROOT, stdio: "ignore" });
};

let server;
const up = async () => {
  try {
    return (await fetch(BASE)).ok;
  } catch {
    return false;
  }
};
const startServer = async () => {
  if (flagValue("--base") || (await up())) return;
  ensureBuild();
  server = spawn("node", [".output/server/index.mjs"], {
    cwd: ROOT,
    env: { ...process.env, HOST: "127.0.0.1", PORT: String(PORT) },
    stdio: "ignore",
  });
  for (let i = 0; i < 100 && !(await up()); i++)
    await new Promise((r) => setTimeout(r, 200));
  if (!(await up())) throw new Error(`The app did not answer on ${BASE}.`);
};

// ---- what to visit ---------------------------------------------------------

const discoverRoutes = async () => {
  const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (m) => new URL(m[1]).pathname,
  );
  const first = (re) => paths.find((p) => re.test(p));
  const words = paths.filter((p) => p.startsWith("/words/"));
  const routes = [
    ...paths.filter((p) => !/^\/(words|parts|kanji)\//.test(p)),
    { path: words.at(-1), sample: true }, // the newest open day
    words[0],
    { path: "/words/2009-10-27", sample: true }, // a rich entry: etymology, pitch, sentences
    {
      path: first(/^\/kanji\//) ?? `/kanji/${encodeURIComponent("水")}`,
      sample: true,
    },
    { path: first(/^\/parts\//), sample: true },
    // Pages that are meant to be 404s: the error look is part of the app.
    { path: "/words/2099-01-01", expect: 404 },
    { path: "/no-such-page", expect: 404 },
  ]
    .filter((r) => r && (typeof r === "string" || r.path))
    .map((r) => (typeof r === "string" ? { path: r } : r));
  const seen = new Set();
  const unique = routes.filter((r) => !seen.has(r.path) && seen.add(r.path));
  const picked = QUICK
    ? unique
        .filter(
          (r) =>
            KEY_ROUTES.includes(r.path) ||
            /^\/(words|kanji|parts)\//.test(r.path) ||
            r.expect,
        )
        .slice(0, 14)
    : unique;
  return ONLY ? picked.filter((r) => r.path.includes(ONLY)) : picked;
};

const slug = (s) =>
  s === "/"
    ? "home"
    : decodeURIComponent(s)
        .replace(/^\//, "")
        .replace(/[^\w぀-鿿-]+/g, "_");

// ---- one page, one look ----------------------------------------------------

let jobCounter = 0;
const newContext = async (browser, vp, mode, season) => {
  const n = ++jobCounter;
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    colorScheme: mode,
    reducedMotion: "reduce",
    hasTouch: vp.phone,
    isMobile: vp.phone,
    baseURL: BASE,
    // The API limits one address; each job claims its own so a long sweep is not throttled.
    extraHTTPHeaders: {
      "x-forwarded-for": `10.${(n >> 8) & 255}.${n & 255}.1`,
    },
  });
  await ctx.addInitScript(
    ([theme, seasonKey, themeKey, s]) => {
      // Only a first visit is seeded: a flow's own pick must survive a reload.
      if (localStorage.getItem(themeKey) === null)
        localStorage.setItem(themeKey, theme);
      if (s && localStorage.getItem(seasonKey) === null)
        localStorage.setItem(seasonKey, s);
    },
    [mode, STORAGE_KEYS.seasonChoice, STORAGE_KEYS.colorTheme, season],
  );
  await ctx.addInitScript(shiftProbe);
  return ctx;
};

/** Collects what the browser reports on its own: errors, bad and foreign requests. */
const watch = (page, found, { expect, noisy } = {}) => {
  trackPending(page);
  const origin = new URL(BASE).origin;
  page.on("pageerror", (e) =>
    found.push({
      id: "page-error",
      level: "error",
      msg: e.message.slice(0, 160),
    }),
  );
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      !noisy &&
      !(expect && /Failed to load resource/.test(m.text()))
    )
      found.push({
        id: "console-error",
        level: "error",
        msg: m.text().slice(0, 160),
      });
  });
  page.on("request", (r) => {
    const u = r.url();
    if (/^(data|blob|about):/.test(u)) return;
    if (new URL(u).origin !== origin)
      found.push({
        id: "external-request",
        level: "error",
        msg: "request leaves the app (core theme, principle 7)",
        where: u.slice(0, 100),
      });
  });
  page.on("response", (r) => {
    if (noisy || r.status() < 400) return;
    if (expect && r.request().isNavigationRequest()) return;
    found.push({
      id: "bad-response",
      level: "error",
      msg: `${r.status()} ${r.request().method()}`,
      where: r.url().replace(origin, "").slice(0, 100),
    });
  });
};

/** Hydrated, no API call in flight, fonts in: faster than `networkidle`, which waits on idle noise. */
const settle = async (page) => {
  await hydrated(page).catch(() => {});
  await page
    .waitForFunction(() => !window.__pending, null, { timeout: 4000 })
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
};

/** Counts the API calls a page has in flight, for `settle`. */
const trackPending = (page) => {
  const bump = (d) => (r) => {
    if (!r.url().includes("/api/")) return;
    page
      .evaluate(
        (n) => (window.__pending = Math.max(0, (window.__pending || 0) + n)),
        d,
      )
      .catch(() => {});
  };
  page.on("request", bump(1));
  page.on("requestfinished", bump(-1));
  page.on("requestfailed", bump(-1));
};

/** The season ids the menu offers, read from the page so the list has one owner. */
let SEASON_IDS = [];
const readSeasons = async (browser) => {
  const page = await browser.newPage({ baseURL: BASE });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await hydrated(page);
  await page.getByRole("button", { name: "Change season" }).click();
  SEASON_IDS = await page
    .locator("[data-season-option]")
    .evaluateAll((els) =>
      els
        .map((e) => e.getAttribute("data-season-option"))
        .filter((id) => id !== "auto"),
    );
  await page.close();
  if (!SEASON_IDS.length) throw new Error("The season menu lists no season.");
};

const results = { pages: [], flows: [], shots: [] };
/** One look (size, mode, season): a single context visits every route in turn, so the cache stays warm. */
const sweepLane = async (browser, routes, vpName, mode, season) => {
  const vp = VIEWPORTS[vpName];
  const ctx = await newContext(browser, vp, mode, season);
  for (const route of routes) {
    const page = await ctx.newPage();
    const found = [];
    watch(page, found, { expect: route.expect });
    const t0 = Date.now();
    const lap = {};
    let mark = t0;
    const tick = (k) => ((lap[k] = Date.now() - mark), (mark = Date.now()));
    try {
      const res = await page.goto(route.path, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      tick("load");
      const status = res?.status() ?? 0;
      if (status !== (route.expect ?? 200))
        found.push({
          id: "status",
          level: "error",
          msg: `answered ${status}, expected ${route.expect ?? 200}`,
        });
      await settle(page);
      tick("settle");
      found.push(...(await page.evaluate(auditPage, { phone: vp.phone })));
      tick("audit");
      if (!vp.phone && !season) found.push(...(await focusAudit(page, 10)));
      tick("focus");
      const cls = await page.evaluate(() => window.__cls ?? 0);
      if (cls > 0.1)
        found.push({
          id: "layout-shift",
          level: cls > 0.25 ? "error" : "warn",
          msg: `layout shift ${cls.toFixed(3)} while loading`,
        });
      const dark = await page.evaluate(() =>
        document.documentElement.classList.contains("dark"),
      );
      if (dark !== (mode === "dark"))
        found.push({
          id: "mode",
          level: "error",
          msg: `asked for ${mode}, page is ${dark ? "dark" : "light"}`,
        });
      if (
        season &&
        (await page.evaluate(() => document.documentElement.dataset.season)) !==
          season
      )
        found.push({
          id: "season",
          level: "error",
          msg: `asked for ${season}, page shows another`,
        });
      const name = `${slug(route.path)}__${vpName}__${mode}${season ? `__${season}` : ""}`;
      const file = join(OUT, "shots", `${name}.jpg`);
      await page.screenshot({
        path: file,
        type: "jpeg",
        quality: 72,
        fullPage: FULL_PAGE,
        animations: "disabled",
      });
      tick("shot");
      results.shots.push({
        name,
        file,
        route: route.path,
        vp: vpName,
        mode,
        season,
      });
    } catch (e) {
      found.push({
        id: "load-failed",
        level: "error",
        msg: String(e.message).split("\n")[0].slice(0, 160),
      });
    }
    results.pages.push({
      route: route.path,
      vp: vpName,
      mode,
      season,
      ms: Date.now() - t0,
      lap,
      found,
    });
    await page.close();
  }
  await ctx.close();
};

const playFlow = async (browser, name, vpName) => {
  const vp = VIEWPORTS[vpName];
  const mode = "dark";
  const ctx = await newContext(browser, vp, mode, null);
  const page = await ctx.newPage();
  const found = [];
  watch(page, found, { noisy: NOISY_FLOWS.has(name) });
  const open = async (path) => {
    const res = await page.goto(path, { waitUntil: "domcontentloaded" });
    await settle(page);
    return res;
  };
  const tag = `flow__${name.replace(/[^\w]+/g, "_").slice(0, 40)}__${vpName}`;
  const shot = async (step) => {
    const file = join(OUT, "shots", `${tag}__${step}.jpg`);
    await page
      .screenshot({
        path: file,
        type: "jpeg",
        quality: 72,
        animations: "disabled",
      })
      .catch(() => {});
    results.shots.push({
      name: `${tag}__${step}`,
      file,
      flow: name,
      vp: vpName,
    });
  };
  const t0 = Date.now();
  let failure = null;
  try {
    await flows[name]({
      page,
      open,
      phone: vp.phone,
      shot,
      seasons: SEASON_IDS,
    });
  } catch (e) {
    failure = String(e.message).split("\n")[0].slice(0, 200);
    await shot("FAILED");
  }
  results.flows.push({
    flow: name,
    vp: vpName,
    ok: !failure,
    failure,
    ms: Date.now() - t0,
    found,
  });
  await ctx.close();
};

// ---- compare with an earlier run -------------------------------------------

const diffShots = async (browser) => {
  if (!COMPARE) return [];
  const page = await browser.newPage();
  const dir = join(OUT, "diff");
  mkdirSync(dir, { recursive: true });
  const changed = [];
  const asUrl = (f) =>
    `data:image/jpeg;base64,${readFileSync(f).toString("base64")}`;
  for (const s of results.shots) {
    const before = join(COMPARE, "shots", `${s.name}.jpg`);
    if (!existsSync(before)) continue;
    const r = await page.evaluate(
      async ([a, b]) => {
        const load = (src) =>
          new Promise((ok, no) =>
            Object.assign(new Image(), {
              src,
              onload() {
                ok(this);
              },
              onerror: no,
            }),
          );
        const [ia, ib] = await Promise.all([load(a), load(b)]);
        const w = Math.max(ia.width, ib.width),
          h = Math.max(ia.height, ib.height);
        const px = (img) => {
          const c = new OffscreenCanvas(w, h).getContext("2d");
          c.drawImage(img, 0, 0);
          return c.getImageData(0, 0, w, h);
        };
        const A = px(ia),
          B = px(ib);
        const out = new OffscreenCanvas(w, h).getContext("2d");
        const D = out.createImageData(w, h);
        let n = 0;
        for (let i = 0; i < A.data.length; i += 4) {
          const d =
            Math.abs(A.data[i] - B.data[i]) +
            Math.abs(A.data[i + 1] - B.data[i + 1]) +
            Math.abs(A.data[i + 2] - B.data[i + 2]);
          const hit = d > 60;
          if (hit) n++;
          D.data[i] = hit ? 255 : A.data[i] * 0.3;
          D.data[i + 1] = hit ? 0 : A.data[i + 1] * 0.3;
          D.data[i + 2] = hit ? 80 : A.data[i + 2] * 0.3;
          D.data[i + 3] = 255;
        }
        out.putImageData(D, 0, 0);
        const blob = await out.canvas.convertToBlob({ type: "image/png" });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let bin = "";
        for (const x of buf) bin += String.fromCharCode(x);
        return {
          ratio: n / (w * h),
          png: btoa(bin),
          sized: ia.width === ib.width && ia.height === ib.height,
        };
      },
      [asUrl(before), asUrl(s.file)],
    );
    if (r.ratio > DIFF_THRESHOLD || !r.sized) {
      const f = join(dir, `${s.name}.png`);
      writeFileSync(f, Buffer.from(r.png, "base64"));
      changed.push({
        name: s.name,
        percent: +(r.ratio * 100).toFixed(2),
        file: f,
      });
    }
  }
  await page.close();
  return changed.sort((a, b) => b.percent - a.percent);
};

// ---- contact sheets --------------------------------------------------------

/** Many screenshots in one image, labelled, so one look covers a whole group. */
const writeSheets = async (browser) => {
  const groups = new Map();
  for (const s of results.shots.filter((s) => s.route)) {
    const k = `${s.vp}__${s.mode}${s.season ? `__${s.season}` : ""}`;
    (groups.get(k) ?? groups.set(k, []).get(k)).push(s);
  }
  const files = [];
  const page = await browser.newPage();
  for (const [k, shots] of groups) {
    const phone = VIEWPORTS[k.split("__")[0]].phone;
    const cols = phone ? 5 : 3;
    const per = phone ? 10 : 6;
    for (let i = 0; i * per < shots.length; i++) {
      const part = shots.slice(i * per, (i + 1) * per);
      const cell = (s) =>
        `<figure><img src="data:image/jpeg;base64,${readFileSync(s.file).toString("base64")}"><figcaption>${s.route}</figcaption></figure>`;
      const dark = k.includes("dark");
      await page.setViewportSize({ width: phone ? 1600 : 1500, height: 400 });
      await page.setContent(
        `<style>body{margin:0;padding:8px;background:${dark ? "#000" : "#888"};font:12px sans-serif;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px}
        figure{margin:0}img{width:100%;display:block;border:1px solid #f0f}figcaption{color:#fff;background:#222;padding:2px 4px}</style>${part.map(cell).join("")}`,
      );
      await page.waitForFunction(() =>
        [...document.images].every((im) => im.complete),
      );
      const file = join(OUT, `sheet__${k}__${i + 1}.png`);
      await page.screenshot({ path: file, fullPage: true });
      files.push(file);
    }
  }
  await page.close();
  return files;
};

// ---- report ----------------------------------------------------------------

const writeReport = (sheets, changed, seconds) => {
  const all = [
    ...results.pages.flatMap((p) =>
      p.found.map((f) => ({
        ...f,
        at: `${p.route} ${p.vp}/${p.mode}${p.season ? "/" + p.season : ""}`,
      })),
    ),
    ...results.flows.flatMap((f) =>
      f.found.map((x) => ({ ...x, at: `flow: ${f.flow} (${f.vp})` })),
    ),
    ...results.flows
      .filter((f) => !f.ok)
      .map((f) => ({
        id: "flow-failed",
        level: "error",
        msg: f.failure,
        at: `flow: ${f.flow} (${f.vp})`,
      })),
  ];
  const groups = new Map();
  for (const f of all) {
    const k = `${f.level}|${f.id}|${f.msg}|${f.where ?? ""}`;
    const g = groups.get(k) ?? groups.set(k, { ...f, at: [] }).get(k);
    g.at.push(f.at);
  }
  const rows = [...groups.values()].sort((a, b) =>
    a.level === b.level
      ? b.at.length - a.at.length
      : a.level === "error"
        ? -1
        : 1,
  );
  const errors = rows.filter((r) => r.level === "error");
  const warns = rows.filter((r) => r.level === "warn");
  const show = (r) => {
    const at =
      r.at.length > 3
        ? `${r.at.slice(0, 3).join("; ")} … (+${r.at.length - 3})`
        : r.at.join("; ");
    return `- **${r.id}** ${r.msg}${r.where ? ` — \`${r.where}\`` : ""} — ${at}`;
  };
  const flowLines = results.flows
    .sort((a, b) => a.flow.localeCompare(b.flow))
    .map(
      (f) =>
        `- ${f.ok ? "PASS" : "FAIL"} ${f.flow} (${f.vp}, ${f.ms}ms)${f.failure ? `: ${f.failure}` : ""}`,
    );
  const md = [
    `# Visual run: ${errors.length ? "FAIL" : "PASS"}`,
    `${results.pages.length} page loads, ${results.flows.length} playtests, ${results.shots.length} screenshots in ${seconds}s. ${errors.length} error kind(s), ${warns.length} warning kind(s).`,
    `Output: ${OUT}`,
    "",
    "## Errors",
    ...(errors.length ? errors.map(show) : ["none"]),
    "",
    "## Warnings",
    ...(warns.length ? warns.map(show) : ["none"]),
    "",
    "## Playtests",
    ...flowLines,
    ...(changed.length
      ? [
          "",
          `## Changed since ${COMPARE} (over ${DIFF_THRESHOLD * 100}% of pixels)`,
          ...changed.map((c) => `- ${c.percent}% ${c.name} — diff: ${c.file}`),
        ]
      : COMPARE
        ? ["", "## Changed", "none"]
        : []),
    "",
    "## Look at",
    ...sheets.map((s) => `- ${s}`),
    `- single shots: ${relative(process.cwd(), join(OUT, "shots"))}/<page>__<size>__<mode>.jpg`,
  ].join("\n");
  writeFileSync(join(OUT, "report.md"), md);
  writeFileSync(
    join(OUT, "report.json"),
    JSON.stringify(
      {
        ok: !errors.length,
        errors,
        warns,
        flows: results.flows,
        pages: results.pages.map(({ found, ...p }) => ({
          ...p,
          found: found.length,
        })),
        changed,
        sheets,
      },
      null,
      1,
    ),
  );
  return { md, errors };
};

// ---- main ------------------------------------------------------------------

/** Runs `tasks` (functions) with at most `JOBS` in flight. */
const pool = async (tasks) => {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(JOBS, tasks.length) }, async () => {
      while (i < tasks.length) await tasks[i++]();
    }),
  );
};

const started = Date.now();
await startServer();
const started0 = Date.now(); // after the server (and any rebuild) is up
const browser = await chromium.launch();
try {
  await readSeasons(browser);
  const routes = await discoverRoutes();
  const tasks = [];
  for (const [vp, mode] of LOOKS) {
    // Pages that share the shell (the other docs chapters, the extra word samples) are walked
    // in one mode per size and never at the narrow size; the key pages get every look.
    const primary = vp === "desktop" ? "light" : "dark";
    const core = (r) => KEY_ROUTES.includes(r.path) || r.expect || r.sample;
    const some = FULL
      ? routes
      : routes.filter((r) =>
          core(r) ? true : vp !== "narrow" && mode === primary,
        );
    tasks.push(() => sweepLane(browser, some, vp, mode, null));
  }
  if (FULL) {
    const some = routes.filter((r) => SEASON_ROUTES.includes(r.path));
    for (const vp of ["desktop", "phone"])
      for (const mode of ["light", "dark"])
        for (const season of SEASON_IDS)
          tasks.push(() => sweepLane(browser, some, vp, mode, season));
  }
  for (const name of Object.keys(flows).filter(
    (n) => !NO_FLOWS && (!ONLY || n.includes(ONLY)),
  ))
    for (const vp of sizesOf(name))
      tasks.push(() => playFlow(browser, name, vp));
  await pool(tasks);
  const sweepDone = Date.now();
  const sheets = await writeSheets(browser);
  const sheetsDone = Date.now();
  const changed = await diffShots(browser);
  console.error(
    `timing: start ${Math.round((started0 - started) / 1000)}s, sweep ${Math.round((sweepDone - started0) / 1000)}s, sheets ${Math.round((sheetsDone - sweepDone) / 1000)}s`,
  );
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  const { md, errors } = writeReport(sheets, changed, seconds);
  console.log(md);
  process.exitCode = errors.length ? 1 : 0;
} finally {
  await browser.close();
  server?.kill();
}
