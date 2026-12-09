/**
 * The address a request came from, for the rate limiter. The socket peer is
 * the only address a client cannot choose, so it is the answer unless the peer
 * is a proxy on this host or network (loopback, private, link-local, unique
 * local). Only then are forwarded headers read: `X-Forwarded-For` from the
 * right, skipping private hops, takes the first public address, which is what
 * the nearest proxy saw. Entries further left are client-supplied and ignored.
 *
 * `CF-Connecting-IP` is read only when the owner opts in
 * (`NUXT_TRUST_CF_CONNECTING_IP`), because it is only true when the server is
 * reachable through Cloudflare alone. Without it, a site behind Cloudflare's
 * edge from a public peer counts every visitor under the edge's address.
 */

import { isIP } from "node:net";

export interface ClientAddressInput {
  /** The socket peer; undefined for an in-process request. */
  peer: string | undefined;
  xff?: string | undefined;
  cf?: string | undefined;
  trustCf?: boolean;
}

/** Strips brackets, a zone, an IPv4 port and the IPv4-mapped prefix (dotted or
 *  in hex). */
function normalise(raw: string): string {
  let ip = raw.trim().toLowerCase();
  if (ip.startsWith("[") && ip.includes("]")) ip = ip.slice(1, ip.indexOf("]"));
  ip = ip.split("%")[0] ?? ip;
  if (ip.startsWith("::ffff:") && ip.includes(".")) ip = ip.slice(7);
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(ip);
  if (mapped) {
    const [hi, lo] = [parseInt(mapped[1]!, 16), parseInt(mapped[2]!, 16)];
    ip = [hi >> 8, hi & 255, lo >> 8, lo & 255].join(".");
  }
  return ip.replace(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/, "$1");
}

export function isPrivateAddress(raw: string): boolean {
  const ip = normalise(raw);
  const v4 = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(ip);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (!ip.includes(":")) return false;
  return (
    ip === "::1" ||
    ip === "::" ||
    /^f[cd][0-9a-f]{2}:/.test(ip) ||
    /^fe[89ab][0-9a-f]:/.test(ip)
  );
}

export function clientAddress(input: ClientAddressInput): string | undefined {
  const { peer, xff, cf, trustCf } = input;
  // Only a real address, so a forged header cannot fill the limiter's memory.
  if (trustCf && cf && isIP(normalise(cf))) return normalise(cf);
  if (!peer) return undefined;
  if (!isPrivateAddress(peer)) return normalise(peer);
  const hops = (xff ?? "").split(",").map(normalise).filter(Boolean);
  for (let i = hops.length - 1; i >= 0; i--) {
    const hop = hops[i]!;
    if (!isPrivateAddress(hop)) return hop;
  }
  return normalise(peer);
}

/**
 * The key the rate limiter counts under. An IPv6 client usually holds a whole
 * /64, so counting its single addresses would give it a fresh bucket per
 * address: every address collapses to its /64 prefix. IPv4, and IPv4-mapped
 * IPv6, stay as the IPv4 address.
 */
export function rateLimitKey(raw: string): string {
  const ip = normalise(raw);
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.split("::");
  const words = (part: string) => (part ? part.split(":") : []);
  const front = words(head);
  const back = tail === undefined ? [] : words(tail);
  const full =
    tail === undefined
      ? front
      : [
          ...front,
          ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"),
          ...back,
        ];
  return (
    full
      .slice(0, 4)
      .map((w) => parseInt(w || "0", 16).toString(16))
      .join(":") + "::/64"
  );
}
