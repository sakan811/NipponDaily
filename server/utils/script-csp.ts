import { createHash } from "node:crypto";

const INLINE_SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi;

/**
 * The `sha256-…` source of every inline script that runs (not one with a
 * `src`, and not a data block such as `application/json`), in the order they
 * appear. The page's own boot script, import map and runtime config change
 * with each build and setting, so the hash is taken from the HTML the server
 * just rendered and a hand-copied one cannot drift. Page text is escaped by
 * Vue, so no reader's text can add a script to the list.
 */
export function inlineScriptSources(html: string): string[] {
  const sources = new Set<string>();
  for (const [, attrs = "", body = ""] of html.matchAll(INLINE_SCRIPT)) {
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = /\btype\s*=\s*["']?([^\s"'>]+)/i
      .exec(attrs)?.[1]
      ?.toLowerCase();
    if (type && type !== "importmap" && !/javascript|module/.test(type))
      continue;
    sources.add(
      `'sha256-${createHash("sha256").update(body).digest("base64")}'`,
    );
  }
  return [...sources];
}

/** A `<meta>` policy that lets scripts run only from this origin and the
 *  page's own inline ones. It adds to the header's policy, never replaces it,
 *  and rides with the HTML, so the page cache keeps it. */
export function scriptPolicyMeta(html: string): string {
  const policy = ["script-src 'self'", ...inlineScriptSources(html)].join(" ");
  return `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
}
