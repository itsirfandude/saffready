export class SecurityStoreUnavailableError extends Error {
  constructor() {
    super("Shared security store unavailable");
    this.name = "SecurityStoreUnavailableError";
  }
}

type UpstashResponse = { result?: unknown; error?: unknown };

/** Shared Redis commands for Vercel's independently scaled function instances. */
export async function securityStoreCommand(command: Array<string | number>): Promise<unknown> {
  const endpoint = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!endpoint || !token) throw new SecurityStoreUnavailableError();

  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
      throw new Error("Invalid security store configuration");
    }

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
