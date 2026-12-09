import { describe, it, expect } from "vitest";
import { clientAddress, rateLimitKey } from "~/server/utils/client-ip";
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

  it("reads an IPv4 address written with a port or as hex-mapped IPv6", () => {
    expect(
      clientAddress({ peer: "10.0.0.2", xff: "203.0.113.5:4711, 10.0.0.1:80" }),
    ).toBe("203.0.113.5");
    expect(clientAddress({ peer: "::ffff:c0a8:1", xff: "6.6.6.6" })).toBe(
      "6.6.6.6",
    );
  });

  it("ignores a trusted CF-Connecting-IP that is not an address", () => {
    expect(
      clientAddress({
        peer: "203.0.113.5",
        cf: "x".repeat(9000),
        trustCf: true,
      }),
    ).toBe("203.0.113.5");
  });

  it("has no address when there is no peer", () => {
    expect(clientAddress({ peer: undefined, xff: "8.8.8.8" })).toBeUndefined();
  });
});

describe("rateLimitKey", () => {
  it("gives every address in one IPv6 /64 the same key", () => {
    const key = rateLimitKey("2001:db8:1:2::1");
    expect(rateLimitKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe(key);
    expect(rateLimitKey("2001:0db8:0001:0002:0:0:0:9")).toBe(key);
    expect(rateLimitKey("2001:db8:1:3::1")).not.toBe(key);
  });

  it("expands a compressed form before cutting", () => {
    expect(rateLimitKey("2001:db8::1")).toBe(
      rateLimitKey("2001:db8:0:0::ffff"),
    );
    expect(rateLimitKey("2001:db8::1")).not.toBe(rateLimitKey("2001:db9::1"));
    expect(rateLimitKey("::1")).toBe(rateLimitKey("::2"));
  });

  it("leaves IPv4, and IPv4-mapped IPv6, as they are", () => {
    expect(rateLimitKey("203.0.113.5")).toBe("203.0.113.5");
    expect(rateLimitKey("::ffff:203.0.113.5")).toBe("203.0.113.5");
    expect(rateLimitKey("203.0.113.5")).not.toBe(rateLimitKey("203.0.113.6"));
  });
});

describe("rate limiter size", () => {
  it("stays bounded under many distinct keys", () => {
    const l = createRateLimiter(5, 60_000);
    for (let i = 0; i < RATE_LIMIT.maxKeys * 3; i++) l.hit(`ip${i}`, i);
    expect(l.size).toBeLessThanOrEqual(RATE_LIMIT.maxKeys);
  });
});
