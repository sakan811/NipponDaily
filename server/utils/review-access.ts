import type { H3Event } from "h3";
import {
  createRemoteJWKSet,
  errors,
  jwtVerify,
  type JWTVerifyGetKey,
} from "jose";
import { badGateway, forbidden, notFound } from "./api-response";

/** What the owner's reviews need to run; see `.env.example`. */
export interface ReviewConfig {
  supabaseUrl: string;
  supabaseSecretKey: string;
  accessIssuer: string;
  accessAudience: string;
  ownerEmail: string;
}

/** The configuration, or undefined when any of it is missing (the feature is off). */
export function reviewConfigOf(raw: unknown): ReviewConfig | undefined {
  const given = (raw ?? {}) as Partial<Record<keyof ReviewConfig, unknown>>;
  const text = (key: keyof ReviewConfig) => String(given[key] ?? "").trim();
  const config: ReviewConfig = {
    supabaseUrl: text("supabaseUrl").replace(/\/+$/, ""),
    supabaseSecretKey: text("supabaseSecretKey"),
    accessIssuer: text("accessIssuer").replace(/\/+$/, ""),
    accessAudience: text("accessAudience"),
    ownerEmail: text("ownerEmail").toLowerCase(),
  };
  return Object.values(config).every(Boolean) ? config : undefined;
}

/** Whether a failed check says something of the token, and not that Access's
 *  keys could not be had (no answer, an error page, a broken key set). */
const isTokenError = (error: unknown): boolean =>
  error instanceof errors.JOSEError &&
  error.code !== errors.JOSEError.code &&
  !(error instanceof errors.JWKSTimeout) &&
  !(error instanceof errors.JWKSInvalid);

/** Whether `token` is one Cloudflare Access signed for this app and its owner.
 *  Throws a `502` when the keys to tell by could not be fetched: the owner is
 *  then offered another try, and not told to be someone else. */
export async function isOwnerToken(
  token: string | undefined,
  config: ReviewConfig,
  keys: JWTVerifyGetKey,
): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: config.accessIssuer,
      audience: config.accessAudience,
      algorithms: ["RS256"],
      requiredClaims: ["exp"],
    });
    return (
      typeof payload.email === "string" &&
      payload.email.toLowerCase() === config.ownerEmail
    );
  } catch (error) {
    if (isTokenError(error)) return false;
    console.error("Access keys:", (error as Error).message);
    throw badGateway("The sign-in service did not answer.");
  }
}

/** Access's public keys, fetched once per server instance and kept by `jose`. */
let accessKeys: { issuer: string; keys: JWTVerifyGetKey } | undefined;
function keysOf(issuer: string): JWTVerifyGetKey {
  if (accessKeys?.issuer !== issuer)
    accessKeys = {
      issuer,
      keys: createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`)),
    };
  return accessKeys.keys;
}

/**
 * Lets only the owner through and returns the configuration: a `404` where the
 * reviews are not set up, a `403` for anyone else. The token is checked here
 * and not only by Access, because the host's own address does not pass it.
 */
export async function requireOwner(event: H3Event): Promise<ReviewConfig> {
  setResponseHeader(event, "cache-control", "no-store");
  const config = reviewConfigOf(useRuntimeConfig(event).review);
  if (!config) throw notFound("No such endpoint.");
  const token = getRequestHeader(event, "cf-access-jwt-assertion");
  if (!(await isOwnerToken(token, config, keysOf(config.accessIssuer))))
    throw forbidden("Only the owner can open the reviews.");
  return config;
}
