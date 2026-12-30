export class SecurityStoreUnavailableError extends Error {
  constructor() {
    super("Shared security store unavailable");
    this.name = "SecurityStoreUnavailableError";
  }
}

export class SecurityStoreConfigurationError extends SecurityStoreUnavailableError {
  constructor() {
    super();
    this.message = "Shared security store configuration is invalid";
    this.name = "SecurityStoreConfigurationError";
  }
}

type UpstashResponse = { result?: unknown; error?: unknown };

/** Returns whether Redis settings are absent or malformed without exposing values. */
export function getSecurityStoreConfigurationIssue(): "missing" | "invalid" | null {
  const endpoint = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!endpoint || !token) return "missing";

  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      return "invalid";
    }
  } catch {
    return "invalid";
  }
  return null;
}

/** Shared Redis commands for Vercel's independently scaled function instances. */
export async function securityStoreCommand(command: Array<string | number>): Promise<unknown> {
  const endpoint = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  const configurationIssue = getSecurityStoreConfigurationIssue();
  if (configurationIssue) throw new SecurityStoreConfigurationError();

  try {
    const url = new URL(endpoint!);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(command),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(2_500),
    });
    if (!response.ok) throw new Error("Security store request failed");

    const payload = await response.json() as UpstashResponse;
    if (!payload || typeof payload !== "object" || Array.isArray(payload) || payload.error !== undefined || !("result" in payload)) {
      throw new Error("Invalid security store response");
    }
    return payload.result;
  } catch {
    // Never include the endpoint, token, response body, or exception text in logs.
    console.error(JSON.stringify({ event: "admin_security_store_unavailable" }));
    throw new SecurityStoreUnavailableError();
  }
}
