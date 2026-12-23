/**
 * The checks `pnpm visual` runs inside every page it opens. `auditPage` runs in
 * the browser (it is serialised by Playwright, so it may use nothing from this
 * file) and returns plain findings; the runner decides what to do with them.
 *
 * Each finding is `{ id, level, msg, where? }`. `error` fails the run, `warn` is
 * reported. What a script can measure lives here (overflow, stacked or
 * overlapping controls, names, contrast, touch size, focus); what only an eye
 * can judge is left to the screenshots the runner saves for an agent to read.
 */

/** Findings from one loaded page. `ctx` says what the viewport is. */
export const auditPage = (ctx) => {
  const out = [];
  const add = (id, level, msg, where) => out.push({ id, level, msg, where });
  const W = document.documentElement.clientWidth;
  const css = (el) => getComputedStyle(el);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    // A 1px box is visually hidden text (`sr-only`, the route announcer): not seen, so not judged.
    if (r.width <= 1 || r.height <= 1) return false;
    // Also false inside a closed <details> and under display:none or hidden ancestors.
    return el.checkVisibility({
      checkOpacity: true,
      checkVisibilityCSS: true,
      contentVisibilityAuto: true,
    });
  };
  /** A short, stable way to point at an element. */
  const sel = (el) => {
    const t = el.getAttribute("data-testid");
    if (t) return `[data-testid=${t}]`;
    const id = el.id ? `#${el.id}` : "";
    const cls = [...el.classList].slice(0, 2).join(".");
    const text = (el.textContent || "").trim().slice(0, 24);
    return `${el.tagName.toLowerCase()}${id}${cls ? "." + cls : ""}${text ? ` "${text}"` : ""}`;
  };
  const all = [...document.body.querySelectorAll("*")].filter(
    (el) => !el.closest("[aria-hidden=true]") || el.matches("a, button"),
  );

  // 1. Horizontal scroll: the page, then what pokes past the right edge.
  const doc = document.documentElement;
  if (doc.scrollWidth > W + 1)
    add(
      "h-scroll",
      "error",
      `page scrolls sideways (${doc.scrollWidth}px > ${W}px)`,
    );
  const poking = all.filter((el) => {
    if (!visible(el) || el.closest("[data-visual-ignore]")) return false;
    const r = el.getBoundingClientRect();
    if (r.right <= W + 1 && r.left >= -1) return false;
    // A scroller's own overflow is the reader's to scroll, not a defect.
    for (let p = el.parentElement; p; p = p.parentElement)
      if (/(auto|scroll)/.test(css(p).overflowX) && p !== doc) return false;
    return !/fixed/.test(css(el).position) || r.left < -1;
  });
  for (const el of poking.slice(0, 5))
    add("overflow-x", "error", "extends past the viewport", sel(el));

  // 2. Header: one row, brand parts on one line, nothing taller than expected.
  const header = document.querySelector("header");
  if (header) {
    const row = header.querySelector("a[href='/']");
    const kids = row ? [...row.children].filter(visible) : [];
    if (kids.length > 1) {
      const mids = kids.map((k) => {
        const r = k.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      if (Math.max(...mids) - Math.min(...mids) > 6)
        add(
          "header-brand-stacked",
          "error",
          "brand logo and name are not on one line",
          sel(row),
        );
    }
    const limit = ctx.phone ? 150 : 140;
    if (header.getBoundingClientRect().height > limit)
      add(
        "header-tall",
        "error",
        `header is ${Math.round(header.getBoundingClientRect().height)}px tall`,
      );
    const nav = header.querySelector("nav[aria-label=Main]");
    if (nav && !ctx.phone && !visible(nav))
      add(
        "header-nav-hidden",
        "error",
        "main navigation is hidden at desktop width",
      );
  }

  // 3. Interactive elements: visible ones must not sit on top of each other.
  const controls = all.filter(
    (el) =>
      el.matches(
        "a[href], button, input, select, textarea, summary, [role=button], [role=slider]",
      ) && visible(el),
  );
  // Sorted by top edge, so each control is compared only with those that start above its bottom.
  const boxes = controls
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .sort((a, b) => a.r.top - b.r.top);
  // Once the page is scrolled, its content passes under a bar that stays put
  // (the header, the flashcards' buttons), and scrolling on clears it. At the top
  // of the page the same overlap hides a control from the start, so it counts.
  const stays = (el) => {
    for (let e = el; e; e = e.parentElement)
      if (/^(sticky|fixed)$/.test(css(e).position)) return true;
    return false;
  };
  const passing = (a, b) => scrollY > 0 && stays(a) !== stays(b);
  let overlaps = 0;
  for (let i = 0; i < boxes.length && overlaps < 5; i++)
    for (
      let j = i + 1;
      j < boxes.length && boxes[j].r.top < boxes[i].r.bottom && overlaps < 5;
      j++
    ) {
      const a = boxes[i],
        b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      // Inline links that wrap onto two lines have boxes that touch by design.
      if (css(a.el).display === "inline" && css(b.el).display === "inline")
        continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (
        w > 4 &&
        h > 4 &&
        (w * h) / Math.min(a.r.width * a.r.height, b.r.width * b.r.height) >
          0.3 &&
        !passing(a.el, b.el)
      ) {
        overlaps++;
        add("overlap", "error", `overlaps ${sel(b.el)}`, sel(a.el));
      }
    }

  // 4. Names: every control and image says what it is.
  for (const el of controls) {
    const name =
      el.getAttribute("aria-label") ||
      el.getAttribute("aria-labelledby") ||
      el.getAttribute("title") ||
      (el.textContent || "").trim() ||
      el.getAttribute("alt") ||
      (el.id && document.querySelector(`label[for="${el.id}"]`)?.textContent) ||
      el.closest("label")?.textContent ||
      el.getAttribute("placeholder");
    if (!name)
      add("no-name", "error", "control has no accessible name", sel(el));
  }
  for (const img of document.images)
    if (!img.hasAttribute("alt"))
      add("img-no-alt", "error", "image has no alt attribute", sel(img));
  if (!document.documentElement.lang)
    add("html-lang", "error", "<html> has no lang");
  const h1s = document.querySelectorAll("h1");
  if (h1s.length !== 1 && !document.querySelector("[data-testid=error-state]"))
    add("h1-count", "warn", `${h1s.length} <h1> on the page (want 1)`);
  let last = 0;
  for (const h of document.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    const n = +h.tagName[1];
    if (last && n > last + 1) {
      add("heading-skip", "warn", `h${last} then h${n}`, sel(h));
      break;
    }
    last = n;
  }

  // 5. Japanese text carries lang="ja" (the docs' rule), counted once per page.
  const cjk = /[぀-ヿ㐀-鿿]/;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const unmarked = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (
      !p ||
      !cjk.test(n.nodeValue) ||
      /^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(p.tagName)
    )
      continue;
    if (!p.closest("[lang=ja], [lang=ja-JP]") && visible(p))
      unmarked.add(sel(p));
  }
  if (unmarked.size)
    add(
      "lang-ja",
      "warn",
      `${unmarked.size} element(s) with Japanese text and no lang="ja"`,
      [...unmarked].slice(0, 3).join(" | "),
    );

  // 6. Contrast of the text a reader sees, against the first opaque paper behind it.
  const probe = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  // A colour string is turned into numbers by the canvas once, however many elements use it.
  const colours = new Map();
  const rgba = (c) => {
    let v = colours.get(c);
    if (v) return v;
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "#000";
    probe.fillStyle = c;
    probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data;
    v = [d[0], d[1], d[2], d[3] / 255];
    colours.set(c, v);
    return v;
  };
  const papers = new Map();
  /** The colour behind an element, or null where an image sits behind it. */
  const paper = (el) => {
    if (papers.has(el)) return papers.get(el);
    const s = css(el);
    let result;
    if (
      s.backgroundImage !== "none" &&
      !/^linear-gradient|^radial-gradient/.test(s.backgroundImage)
    )
      result = null;
    else {
      const c = rgba(s.backgroundColor);
      if (c[3] >= 1) result = c;
      else {
        const under = el.parentElement
          ? paper(el.parentElement)
          : [255, 255, 255, 1];
        result =
          under &&
          (c[3] > 0
            ? [0, 1, 2]
                .map((i) => c[i] * c[3] + under[i] * (1 - c[3]))
                .concat(1)
            : under);
      }
    }
    papers.set(el, result);
    return result;
  };
  const lum = ([r, g, b]) => {
    const f = (v) =>
      (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const low = new Map();
  for (const el of all) {
    if (!visible(el) || el.closest("[data-visual-ignore], svg")) continue;
    const own = [...el.childNodes].some(
      (n) => n.nodeType === 3 && n.nodeValue.trim(),
    );
    if (!own) continue;
    const s = css(el);
    const bg = paper(el);
    if (!bg) continue;
    const fg = rgba(s.color);
    const a = fg[3] * (+s.opacity || 1);
    const mix = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));
    const [l1, l2] = [lum(mix), lum(bg)];
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const px = parseFloat(s.fontSize);
    const large = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    const need = large ? 3 : 4.5;
    if (ratio < need) {
      const k = `${s.color}|${Math.round(ratio * 10)}`;
      if (!low.has(k)) low.set(k, { el, ratio, need, n: 0 });
      low.get(k).n++;
    }
  }
  for (const { el, ratio, need, n } of [...low.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, 4))
    add(
      "contrast",
      "warn",
      `contrast ${ratio.toFixed(2)}:1 (needs ${need}:1), ${n} element(s)`,
      sel(el),
    );

  // 7. Touch: a finger needs 44px (principle 6), checked on the phone only.
  if (ctx.phone) {
    const small = controls.filter((el) => {
      const r = el.getBoundingClientRect();
      if (
        el.matches("a") &&
        el.closest("p, li") &&
        css(el).display === "inline"
      )
        return false;
      return r.height < 43.5 || r.width < 43.5;
    });
    for (const el of small.slice(0, 6)) {
      const r = el.getBoundingClientRect();
      add(
        "tap-size",
        "warn",
        `${Math.round(r.width)}x${Math.round(r.height)}px target`,
        sel(el),
      );
    }
  }

  // 8. Text clipped by its own box (not an ellipsis the design chose).
  for (const el of all) {
    if (!visible(el)) continue;
    const s = css(el);
    if (
      /hidden|clip/.test(s.overflowX) &&
      s.textOverflow !== "ellipsis" &&
      el.scrollWidth > el.clientWidth + 2 &&
      (el.textContent || "").trim() &&
      !el.closest("[data-visual-ignore]") &&
      !s.whiteSpace.startsWith("pre")
    ) {
      add("clipped", "warn", "text is cut off by its container", sel(el));
      break;
    }
  }

  return out;
};

/** Tabs through a page and reports the stops that show no focus indicator. */
export const focusAudit = async (page, stops = 12) => {
  const out = [];
  await page.evaluate(() => document.body.focus());
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const outline =
        s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
      const ring = s.boxShadow !== "none";
      const b = el.getBoundingClientRect();
      const name = (
        el.getAttribute("aria-label") ||
        el.textContent ||
        el.tagName
      )
        .trim()
        .slice(0, 24);
      return { ok: outline || ring, name, hidden: b.width < 1 || b.height < 1 };
    });
    if (r && !r.ok && !r.hidden)
      out.push({
        id: "focus-ring",
        level: "warn",
        msg: "keyboard focus shows no ring",
        where: r.name,
      });
  }
  return out;
};

/** Installed before the page loads: collects layout shift for the run. */
export const shiftProbe = () => {
  window.__cls = 0;
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    // The engine has no layout-shift entries.
  }
};
