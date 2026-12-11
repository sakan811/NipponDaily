/**
 * Whether the app runs on a serverless host, where a CDN sits in front of
 * short-lived instances and CPU time is the scarce resource. Hosts announce
 * themselves with a variable of their own; `SERVERLESS=1` says it for any
 * other, and `SERVERLESS=0` turns it off. Data-free, so the build
 * configuration and the server both read it.
 */
export function onServerlessHost(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.SERVERLESS === "0") return false;
  return Boolean(
    env.SERVERLESS === "1" || env.VERCEL || env.CF_PAGES || env.WORKERS_CI,
  );
}
