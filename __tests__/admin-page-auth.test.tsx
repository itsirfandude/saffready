import { describe, expect, it, vi } from "vitest";

const sessionCheck = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock("@/src/lib/admin-auth", () => ({ hasAdminSession: sessionCheck }));
vi.mock("@/components/AdminPanel", () => ({ default: (props: { initialAuthenticated: boolean }) => props }));

import AdminPage from "@/app/admin/page";

describe("admin page session restoration", () => {
  it("passes only the server-validated session state to the panel", async () => {
    sessionCheck.mockResolvedValueOnce(true);
    await expect(AdminPage()).resolves.toMatchObject({ props: { initialAuthenticated: true } });
    sessionCheck.mockResolvedValueOnce(false);
    await expect(AdminPage()).resolves.toMatchObject({ props: { initialAuthenticated: false } });
  });
});
