import { describe, it, expect } from "vitest";
import { createRateLimiter, isRateLimited } from "~/server/utils/rate-limit";
import { RATE_LIMIT } from "~~/shared/endpoints";

describe("isRateLimited", () => {
  it("guards the API and the share images", () => {
    expect(isRateLimited("/api/daily-word")).toBe(true);
    expect(isRateLimited("/api/explore")).toBe(true);
    expect(isRateLimited("/og.png")).toBe(true);
  });

  it("guards a page asked with a query it reads, which no cache holds yet", () => {
    expect(isRateLimited("/explore?q=mizu")).toBe(true);
    expect(isRateLimited("/learn?level=N5&set=2")).toBe(true);
    expect(isRateLimited("/?level=N5")).toBe(true);
    expect(isRateLimited("//?level=N5")).toBe(true);
    expect(isRateLimited("/api/explore?q=mizu")).toBe(true);
  });

  it("leaves pages and files alone", () => {
    expect(isRateLimited("/explore")).toBe(false);
    expect(isRateLimited("/explore?")).toBe(false);
    expect(isRateLimited("/constructor?x=1")).toBe(false);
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
    l.hit("a", 1000); // first scan (a window since the start); nothing to drop
    l.hit("b", 1500); // no scan: under a window since the last one
    expect(l.size).toBe(2);

    // At t=2000 a scan runs: a has expired and is dropped, b has not.
    l.hit("c", 2000);
    expect(l.size).toBe(2);

    // b expired at t=2500, but no scan is due until t=3000, so it is still held.
    l.hit("d", 2999);
    expect(l.size).toBe(3);

    // The scan at t=3000 drops b and c, both expired; d is still live.
    l.hit("e", 3000);
    expect(l.size).toBe(2);
  });

  it("drops an expired window before a live one when full between sweeps", () => {
    const l = createRateLimiter(1, 1000, 3);
    l.hit("a", 500);
    l.hit("b", 600);
    l.hit("s", 1000); // the sweep: nothing has expired yet
    l.hit("a", 1500); // a renews and moves behind b and s
    l.hit("d", 1700); // full, no sweep due: b, expired, is dropped
    expect(l.hit("a", 1701).allowed).toBe(false);
    expect(l.size).toBe(3);
  });

  it("defaults to a limit a person browsing will not reach", () => {
    expect(RATE_LIMIT.limit).toBeGreaterThanOrEqual(60);
    const l = createRateLimiter();
    for (let i = 0; i < RATE_LIMIT.limit; i++) l.hit("a", 0);
    expect(l.hit("a", 1).allowed).toBe(false);
  });
});
