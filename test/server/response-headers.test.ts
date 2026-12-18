import { describe, expect, it } from "vitest";
import { HSTS_HEADER, SECURITY_HEADERS } from "~~/shared/endpoints";
import { ROUTES } from "~~/shared/routes";
import { isHttps, securityHeadersFor } from "~/server/utils/security-headers";

describe("SECURITY_HEADERS", () => {
  it("closes base, form and object, keeps loads to this origin, and names the browser features and window", () => {
    const csp = SECURITY_HEADERS["content-security-policy"];
    for (const part of [
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "object-src 'none'",
      "connect-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      "media-src 'self'",
      "manifest-src 'self'",
      "worker-src 'none'",
      "frame-src 'none'",
    ])
      expect(csp).toContain(part);
    expect(SECURITY_HEADERS["permissions-policy"]).toContain("camera=()");
    expect(SECURITY_HEADERS["cross-origin-opener-policy"]).toBe("same-origin");
  });
});

describe("securityHeadersFor", () => {
  it("keeps this origin's resources to itself, except the share image", () => {
    const page = securityHeadersFor({ path: "/", https: false });
    expect(page["cross-origin-resource-policy"]).toBe("same-origin");
    const og = securityHeadersFor({
      path: `${ROUTES.shareImage}?date=x`,
      https: false,
    });
    expect(og["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  it("sends HSTS on HTTPS only", () => {
    expect(securityHeadersFor({ path: "/", https: false })).not.toHaveProperty(
      "strict-transport-security",
    );
    expect(securityHeadersFor({ path: "/", https: true })).toMatchObject({
      "strict-transport-security": HSTS_HEADER,
    });
  });

  it("reads HTTPS from the socket or the proxy's first forwarded value", () => {
    expect(isHttps(true, undefined)).toBe(true);
    expect(isHttps(false, "https")).toBe(true);
    expect(isHttps(false, "https, http")).toBe(true);
    expect(isHttps(false, "http, https")).toBe(false);
    expect(isHttps(false, undefined)).toBe(false);
  });
});
