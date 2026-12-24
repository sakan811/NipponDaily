import type { H3Event } from "h3";
import {
  HSTS_HEADER,
  SECURITY_HEADERS,
  SHARE_IMAGE_RESOURCE_POLICY,
} from "~~/shared/endpoints";
import { headerValue } from "./header-value";
import { ROUTES } from "~~/shared/routes";

/** What a request is, as far as the security headers are concerned. */
export interface HeaderRequest {
  path: string;
  /** The socket is TLS, or the proxy in front said `https`. */
  https: boolean;
}

/** The security headers one response carries: the fixed set, the share image's
 *  open resource policy, and HSTS on HTTPS only. */
export function securityHeadersFor({
  path,
  https,
}: HeaderRequest): Record<string, string> {
  const headers: Record<string, string> = { ...SECURITY_HEADERS };
  if ((path.split("?")[0] ?? "") === ROUTES.shareImage)
    headers["cross-origin-resource-policy"] = SHARE_IMAGE_RESOURCE_POLICY;
  if (https) headers["strict-transport-security"] = HSTS_HEADER;
  return headers;
}

/** Whether the request came in over HTTPS: a TLS socket, or the first
 *  `x-forwarded-proto` value (the header `response-cache` already reads). */
export function isHttps(
  encrypted: boolean | undefined,
  forwardedProto: string | string[] | undefined,
): boolean {
  if (encrypted) return true;
  const first = (headerValue(forwardedProto) ?? "")
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  return first === "https";
}

/** The security headers for the answer to one request, whatever sends it. */
export function requestHeadersFor(event: H3Event): Record<string, string> {
  const { req } = event.node;
  const https = isHttps(
    Boolean((req.socket as { encrypted?: boolean } | undefined)?.encrypted),
    req.headers["x-forwarded-proto"],
  );
  return securityHeadersFor({ path: event.path ?? req.url ?? "", https });
}
