import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { limit, cookieState } = vi.hoisted(() => ({ limit: vi.fn(), cookieState: { value: undefined as string | undefined } }));
vi.mock("@/src/lib/admin-rate-limit", () => ({ checkAdminLoginRateLimit: limit }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => name === "saffready_admin" && cookieState.value ? { value: cookieState.value } : undefined }) }));
import { POST } from "@/app/api/admin/login/route";
import { hasAdminSession } from "@/src/lib/admin-auth";

const authenticationEnvironmentKeys = ["ADMIN_PASSWORD", "ADMIN_SESSION_SECRET", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"] as const;
beforeEach(() => {
  for (const key of authenticationEnvironmentKeys) delete process.env[key];
});
afterEach(() => {
  vi.unstubAllGlobals();
  limit.mockReset();
  cookieState.value = undefined;
  for (const key of authenticationEnvironmentKeys) delete process.env[key];
});
function request(password: string) { return new Request("https://app.test/api/admin/login", { method: "POST", headers: { origin: "https://app.test", "content-type": "application/json" }, body: JSON.stringify({ password }) }); }
describe("admin login hardening", () => {
  it("reports missing configuration separately from unavailable Redis", async () => {
    process.env.ADMIN_PASSWORD = "correct horse battery";
    process.env.ADMIN_SESSION_SECRET = "x".repeat(48);
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    const response = await POST(request("correct horse battery"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Admin authentication is not configured" });
    expect(limit).not.toHaveBeenCalled();
  });

  it("reports malformed Redis configuration without attempting authentication", async () => {
    process.env.ADMIN_PASSWORD = "correct horse battery";
    process.env.ADMIN_SESSION_SECRET = "x".repeat(48);
    process.env.UPSTASH_REDIS_REST_URL = "http://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "redis-token";
    const response = await POST(request("correct horse battery"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Admin authentication is not configured" });
    expect(limit).not.toHaveBeenCalled();
  });

  it("keeps Redis failures distinct from invalid credentials", async () => {
    process.env.ADMIN_PASSWORD = "correct horse battery";
    process.env.ADMIN_SESSION_SECRET = "x".repeat(48);
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "redis-token";
    limit.mockRejectedValueOnce(new Error("offline"));
    const response = await POST(request("wrong"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Admin authentication is temporarily unavailable" });
  });

  it("blocks after repeated failures and permits recovery after refill", async () => {
    process.env.ADMIN_PASSWORD = "correct horse battery"; process.env.ADMIN_SESSION_SECRET = "x".repeat(48);
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example"; process.env.UPSTASH_REDIS_REST_TOKEN = "redis-token";
    let tokens = 5;
    limit.mockImplementation(async () => tokens > 0 ? (tokens--, { allowed: true, retryAfterSeconds: 0 }) : { allowed: false, retryAfterSeconds: 30 });
    for (let attempt = 0; attempt < 5; attempt++) expect((await POST(request("wrong"))).status).toBe(401);
    const blocked = await POST(request("correct horse battery")); expect(blocked.status).toBe(429); expect(blocked.headers.get("retry-after")).toBe("30");
    tokens = 1;
    const recovered = await POST(request("correct horse battery")); expect(recovered.status).toBe(200); expect(recovered.headers.get("set-cookie")).toContain("HttpOnly");
  });
  it("keeps a successful login active when the page is refreshed with its persistent cookie", async () => {
    process.env.ADMIN_PASSWORD = "correct horse battery"; process.env.ADMIN_SESSION_SECRET = "x".repeat(48);
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example"; process.env.UPSTASH_REDIS_REST_TOKEN = "redis-token";
    limit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result: null }) }));
    const response = await POST(request("correct horse battery"));
    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie") || "";
    cookieState.value = decodeURIComponent(cookie.match(/saffready_admin=([^;]+)/)?.[1] || "");
    expect(cookie).toContain("HttpOnly"); expect(cookie.toLowerCase()).toContain("samesite=strict"); expect(cookie).toContain("Max-Age=43200");
    await expect(hasAdminSession()).resolves.toBe(true);
  });
  it("rejects missing and untrusted origins without invoking authentication", async () => {
    for (const origin of [undefined, "https://attacker.test"]) {
      const headers = new Headers({ "content-type": "application/json" }); if (origin) headers.set("origin", origin);
      expect((await POST(new Request("https://app.test/api/admin/login", { method: "POST", headers, body: JSON.stringify({ password: "x" }) }))).status).toBe(403);
    }
    expect(limit).not.toHaveBeenCalled();
  });
});
