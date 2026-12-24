import { PAGE_QUERY_KEYS } from "~~/shared/explore-query";

/** A request path cut at its first `?`: the pathname and the query. A later
 *  `?` is a legal character of the query, so it stays there. */
export function splitQuery(path: string): [pathname: string, query: string] {
  const at = path.indexOf("?");
  return at < 0 ? [path, ""] : [path.slice(0, at), path.slice(at + 1)];
}

/**
 * The path a page request should have been made to: without a trailing slash,
 * and without every query parameter the path does not read
 * (`PAGE_QUERY_KEYS`), or `undefined` when it is already that. A CDN keys its
 * copies on the whole URL, so a client adding `?x=1`, `?x=2`, … to one page, or
 * a slash, would make the host render it again each time; sending it to the
 * clean URL costs a redirect, and the clean URL is cached.
 *
 * The router hands over a decoded path, so the pathname is encoded again: a
 * header cannot hold Japanese, and a browser drops a raw tab, which would turn
 * `/<tab>/host` into another site's address.
 */
export function cleanPagePath(path: string): string | undefined {
  // Only a path on this site: `//host/` or a backslash would make the redirect
  // point at another host.
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
    return;
  const [pathname, query] = splitQuery(path);
  const clean =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
  const params = new URLSearchParams(query);
  let changed = clean !== pathname;
  const known = PAGE_QUERY_KEYS[clean] ?? [];
  for (const key of [...new Set(params.keys())]) {
    if (!known.includes(key)) {
      params.delete(key);
      changed = true;
    }
  }
  if (!changed) return;
  const rest = params.toString();
  const encoded = clean.split("/").map(encodeURIComponent).join("/");
  return encoded + (rest ? `?${rest}` : "");
}

/** Whether a user agent is one of the listed scrapers (a substring, any case). */
export function isScraper(
  userAgent: string | undefined,
  agents: readonly string[],
): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return agents.some((agent) => ua.includes(agent.toLowerCase()));
}
