import { describe, expect, it } from "vitest";
import { SECURITY_HEADERS } from "~~/shared/endpoints";

describe("SECURITY_HEADERS", () => {
  it("closes base, form and object, and names the browser features and window", () => {
    const csp = SECURITY_HEADERS["content-security-policy"];
    for (const part of [
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "object-src 'none'",
    ])
      expect(csp).toContain(part);
    expect(SECURITY_HEADERS["permissions-policy"]).toContain("camera=()");
    expect(SECURITY_HEADERS["cross-origin-opener-policy"]).toBe("same-origin");
  });
});
