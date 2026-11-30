import { describe, it, expect } from "vitest";
import { createRateLimiter, isRateLimited } from "~/server/utils/rate-limit";
import { RATE_LIMIT } from "~~/shared/endpoints";

describe("isRateLimited", () => {
  it("guards the API and the share images", () => {
    expect(isRateLimited("/api/daily-word")).toBe(true);
    expect(isRateLimited("/api/explore")).toBe(true);
    expect(isRateLimited("/og.png")).toBe(true);
  });

  it("leaves pages and files alone", () => {
    expect(isRateLimited("/")).toBe(false);
    expect(isRateLimited("/docs/api")).toBe(false);
    expect(isRateLimited("/sitemap.xml")).toBe(false);
  });
});

describe("createRateLimiter", () => {
  it("allows up to the limit, then refuses until the window resets", () => {
    const l = createRateLimiter(3, 60_000);
    expect(l.hit("a", 0).allowed).toBe(true);
    expect(l.hit("a", 1000).allowed).toBe(true);
    expect(l.hit("a", 2000).allowed).toBe(true);
    const refused = l.hit("a", 3000);
    expect(refused.allowed).toBe(false);
    expect(refused.retryAfter).toBe(57);
    expect(l.hit("a", 60_000).allowed).toBe(true);
  });

  it("counts each address separately", () => {
    const l = createRateLimiter(1, 60_000);
    expect(l.hit("a", 0).allowed).toBe(true);
    expect(l.hit("a", 1).allowed).toBe(false);
    expect(l.hit("b", 2).allowed).toBe(true);
  });

  it("never reports less than one second to wait", () => {
    const l = createRateLimiter(1, 60_000);
    l.hit("a", 0);
    expect(l.hit("a", 59_999.5).retryAfter).toBe(1);
  });

  it("forgets expired windows instead of growing without bound", () => {
    const l = createRateLimiter(5, 1000);
    for (let i = 0; i < 1001; i++) l.hit(`ip${i}`, 0);
    expect(l.size).toBe(1001);
    l.hit("late", 5000);
    expect(l.size).toBe(1);
  });

  it("scans for expired windows at most once per window", () => {
    const l = createRateLimiter(5, 1000);
    // 1001 addresses from t=500: all live at t=1000, when the first scan runs.
    for (let i = 0; i < 1001; i++) l.hit(`ip${i}`, 500);
    expect(l.size).toBe(1001);
    l.hit("trigger", 1000); // scans (1000 ms since the start); nothing has expired yet
    expect(l.size).toBe(1002);

    // At t=1500 the t=500 addresses have expired, but a scan ran at t=1000,
    // so this hit does not scan again.
    l.hit("within", 1500);
    expect(l.size).toBe(1003);

    // A full window after that scan, the expired addresses are forgotten once.
    l.hit("next", 2000);
    expect(l.size).toBe(2);
  });

  it("defaults to a limit a person browsing will not reach", () => {
    expect(RATE_LIMIT.limit).toBeGreaterThanOrEqual(60);
    const l = createRateLimiter();
    for (let i = 0; i < RATE_LIMIT.limit; i++) l.hit("a", 0);
    expect(l.hit("a", 1).allowed).toBe(false);
  });
});
