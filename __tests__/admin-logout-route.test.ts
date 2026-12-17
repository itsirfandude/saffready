import { afterEach, describe, expect, it, vi } from "vitest";
import { SecurityStoreUnavailableError } from "@/src/lib/admin-security-store";
const { revoke } = vi.hoisted(() => ({ revoke: vi.fn() }));
vi.mock("@/src/lib/admin-auth", () => ({ adminCookie: { name: "saffready_admin", options: { httpOnly: true, sameSite: "strict", path: "/" } }, getAdminSessionFromRequest: vi.fn(async () => "session-token"), revokeAdminSession: revoke }));
import { POST } from "@/app/api/admin/logout/route";

afterEach(() => revoke.mockReset());
describe("admin logout", () => {
  it("revokes the presented session and clears its cookie", async () => {
    const response = await POST(new Request("https://app.test/api/admin/logout", { method: "POST", headers: { origin: "https://app.test", cookie: "saffready_admin=session-token" } }));
    expect(response.status).toBe(200); expect(revoke).toHaveBeenCalledWith("session-token"); expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
  it("rejects missing and invalid origins", async () => {
    for (const origin of [undefined, "null", "https://attacker.test"]) {
      const headers = new Headers(); if (origin) headers.set("origin", origin);
      expect((await POST(new Request("https://app.test/api/admin/logout", { method: "POST", headers }))).status).toBe(403);
    }
    expect(revoke).not.toHaveBeenCalled();
  });
  it("keeps the cookie when Redis cannot record revocation", async () => {
    revoke.mockRejectedValueOnce(new SecurityStoreUnavailableError());
    const response = await POST(new Request("https://app.test/api/admin/logout", { method: "POST", headers: { origin: "https://app.test", cookie: "saffready_admin=session-token" } }));
    expect(response.status).toBe(503);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("Retry") });
  });
});
