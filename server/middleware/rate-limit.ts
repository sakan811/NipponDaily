import { tooManyRequests } from "../utils/api-response";
import { clientAddress, rateLimitKey } from "../utils/client-ip";
import { createRateLimiter, isRateLimited } from "../utils/rate-limit";

const limiter = createRateLimiter();

/**
 * Answers `429` with `Retry-After` when one address asks the API or the share
 * images too often (see `server/utils/rate-limit.ts`). A request with no
 * client address, such as a page asking the API in-process while it renders, is
 * never counted.
 */
export default defineEventHandler((event) => {
  const path = event.path.split("?")[0] ?? "";
  if (!isRateLimited(path)) return;

  const trustCf = [true, 1, "1", "true"].includes(
    useRuntimeConfig(event).trustCfConnectingIp as boolean | number | string,
  );
  const ip = clientAddress({
    peer: getRequestIP(event),
    xff: getRequestHeader(event, "x-forwarded-for"),
    cf: getRequestHeader(event, "cf-connecting-ip"),
    trustCf,
  });
  if (!ip) return;

  const { allowed, retryAfter } = limiter.hit(rateLimitKey(ip));
  if (allowed) return;

  throw tooManyRequests(
    event,
    retryAfter,
    "Too many requests. Try again shortly.",
  );
});
