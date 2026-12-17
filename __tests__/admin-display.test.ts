import { describe, expect, it } from "vitest";
import { formatAdminTimestamp } from "@/src/lib/admin-display";

describe("Admin timestamp display", () => {
  it("formats persisted ISO timestamps in Asia/Kolkata", () => {
    expect(formatAdminTimestamp("2026-12-17T00:00:00.000Z")).toBe("17 Dec 2026, 5:30 am IST");
  });

  it("returns null for missing or invalid persisted values", () => {
    expect(formatAdminTimestamp(null)).toBeNull();
    expect(formatAdminTimestamp("not-a-timestamp")).toBeNull();
  });
});
