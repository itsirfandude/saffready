import { afterEach, describe, expect, it, vi } from "vitest";
const { limit } = vi.hoisted(() => ({ limit: vi.fn() }));
vi.mock("@/src/lib/admin-rate-limit", () => ({ checkAdminLoginRateLimit: limit }));
import { POST } from "@/app/api/admin/login/route";

const env = { password: process.env.ADMIN_PASSWORD, secret: process.env.ADMIN_SESSION_SECRET };
afterEach(() => { limit.mockReset(); if (env.password === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = env.password; if (env.secret === undefined) delete process.env.ADMIN_SESSION_SECRET; else process.env.ADMIN_SESSION_SECRET = env.secret; });
function request(password: string) { return new Request("https://app.test/api/admin/login", { method: "POST", headers: { origin: "https://app.test", "content-type": "application/json" }, body: JSON.stringify({ password }) }); }
describe("admin login hardening", () => {
  it("blocks after repeated failures and permits recovery after refill", async () => {
    process.env.ADMIN_PASSWORD = "correct horse battery"; process.env.ADMIN_SESSION_SECRET = "x".repeat(48);
    let tokens = 5;
    limit.mockImplementation(async () => tokens > 0 ? (tokens--, { allowed: true, retryAfterSeconds: 0 }) : { allowed: false, retryAfterSeconds: 30 });
    for (let attempt = 0; attempt < 5; attempt++) expect((await POST(request("wrong"))).status).toBe(401);
    const blocked = await POST(request("correct horse battery")); expect(blocked.status).toBe(429); expect(blocked.headers.get("retry-after")).toBe("30");
    tokens = 1;
    const recovered = await POST(request("correct horse battery")); expect(recovered.status).toBe(200); expect(recovered.headers.get("set-cookie")).toContain("HttpOnly");
  });
  it("rejects missing and untrusted origins without invoking authentication", async () => {
    for (const origin of [undefined, "https://attacker.test"]) {
      const headers = new Headers({ "content-type": "application/json" }); if (origin) headers.set("origin", origin);
      expect((await POST(new Request("https://app.test/api/admin/login", { method: "POST", headers, body: JSON.stringify({ password: "x" }) }))).status).toBe(403);
    }
    expect(limit).not.toHaveBeenCalled();
  });
});
