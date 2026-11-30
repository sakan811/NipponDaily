/**
 * A fixed-window request limiter, kept in process memory only: a client's
 * address is counted for one window and dropped by the first request that
 * arrives after a sweep is due (at most one sweep per window; there is no
 * timer, so a quiet instance keeps an expired address until its next request).
 * Nothing is written anywhere. Each server instance counts for itself, so on a
 * platform that runs several instances the limit is per instance. It is a
 * brake on a runaway client, not a quota.
 */

import { RATE_LIMIT } from "~~/shared/endpoints";
import { API_PREFIX, ROUTES } from "~~/shared/routes";

/** What the limiter guards: the JSON API and the share images, the two places
 *  a request does real work. Pages are cached by the CDN. */
export function isRateLimited(path: string): boolean {
  return path.startsWith(API_PREFIX) || path === ROUTES.shareImage;
}

export interface RateVerdict {
  allowed: boolean;
  /** Whole seconds until the client's window resets (at least 1). */
  retryAfter: number;
}

export function createRateLimiter(
  limit: number = RATE_LIMIT.limit,
  windowMs: number = RATE_LIMIT.windowMs,
) {
  const windows = new Map<string, { start: number; count: number }>();
  let lastSweep = 0;

  function sweep(now: number) {
    for (const [key, w] of windows) {
      if (now - w.start >= windowMs) windows.delete(key);
    }
  }

  return {
    hit(key: string, now: number = Date.now()): RateVerdict {
      // Expired windows are dropped on a sweep, at most once per window, so a
      // busy map is not scanned on every hit. The sweep runs inside a request:
      // with no traffic nothing runs and the map is left as it was.
      if (now - lastSweep >= windowMs) {
        sweep(now);
        lastSweep = now;
      }
      let w = windows.get(key);
      if (!w || now - w.start >= windowMs) {
        w = { start: now, count: 0 };
        windows.set(key, w);
      }
      w.count += 1;
      return {
        allowed: w.count <= limit,
        retryAfter: Math.max(1, Math.ceil((w.start + windowMs - now) / 1000)),
      };
    },
    get size() {
      return windows.size;
    },
  };
}
