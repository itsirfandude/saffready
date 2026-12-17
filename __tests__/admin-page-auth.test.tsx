import { describe, expect, it, vi } from "vitest";

const sessionCheck = vi.hoisted(() => vi.fn<() => Promise<"authenticated" | "unauthenticated" | "unavailable">>());
vi.mock("@/src/lib/admin-auth", () => ({ getAdminSessionStateFromCookies: sessionCheck }));
vi.mock("@/components/AdminPanel", () => ({ default: (props: { initialAuthenticated: boolean; initialAuthUnavailable: boolean }) => props }));

import AdminPage from "@/app/admin/page";

describe("admin page session restoration", () => {
  it("passes only the server-validated session state to the panel", async () => {
    sessionCheck.mockResolvedValueOnce("authenticated");
    await expect(AdminPage()).resolves.toMatchObject({ props: { initialAuthenticated: true } });
    sessionCheck.mockResolvedValueOnce("unauthenticated");
    await expect(AdminPage()).resolves.toMatchObject({ props: { initialAuthenticated: false, initialAuthUnavailable: false } });
  });

  it("keeps a Redis outage separate from an expired session on page refresh", async () => {
    sessionCheck.mockResolvedValueOnce("unavailable");
    await expect(AdminPage()).resolves.toMatchObject({ props: { initialAuthenticated: false, initialAuthUnavailable: true } });
  });
});
