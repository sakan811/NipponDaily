import { describe, it, expect } from "vitest";
import { clientAddress } from "~/server/utils/client-ip";
import { createRateLimiter } from "~/server/utils/rate-limit";
import { RATE_LIMIT } from "~~/shared/endpoints";

describe("clientAddress", () => {
  it("ignores a spoofed X-Forwarded-For from a public peer", () => {
    expect(clientAddress({ peer: "203.0.113.5", xff: "8.8.8.8" })).toBe(
      "203.0.113.5",
    );
  });

  it("ignores CF-Connecting-IP unless opted in", () => {
    const input = { peer: "10.0.0.2", cf: "1.2.3.4", xff: "9.9.9.9" };
    expect(clientAddress(input)).toBe("9.9.9.9");
    expect(clientAddress({ ...input, trustCf: true })).toBe("1.2.3.4");
  });

  it("walks the chain from the right behind a private peer", () => {
    expect(
      clientAddress({
        peer: "127.0.0.1",
        xff: "6.6.6.6, 198.51.100.7, 10.1.1.1",
      }),
    ).toBe("198.51.100.7");
    expect(clientAddress({ peer: "::ffff:192.168.1.2", xff: "6.6.6.6" })).toBe(
      "6.6.6.6",
    );
    expect(clientAddress({ peer: "fd00::1", xff: "2001:db8::1" })).toBe(
      "2001:db8::1",
    );
  });

  it("falls back to the peer when the chain has no public hop", () => {
    expect(clientAddress({ peer: "127.0.0.1", xff: "10.0.0.5" })).toBe(
      "127.0.0.1",
    );
    expect(clientAddress({ peer: "::1" })).toBe("::1");
  });

  it("has no address when there is no peer", () => {
    expect(clientAddress({ peer: undefined, xff: "8.8.8.8" })).toBeUndefined();
  });
});

describe("rate limiter size", () => {
  it("stays bounded under many distinct keys", () => {
    const l = createRateLimiter(5, 60_000);
    for (let i = 0; i < RATE_LIMIT.maxKeys * 3; i++) l.hit(`ip${i}`, i);
    expect(l.size).toBeLessThanOrEqual(RATE_LIMIT.maxKeys);
  });
});
