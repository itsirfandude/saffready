import { describe, expect, it, vi } from "vitest";
import { createAdminLoginRateLimiter } from "@/src/lib/admin-rate-limit";

describe("shared admin login rate limiter", () => {
  it("uses the Redis atomic bucket result and hashed identity key", async () => {
    const command = vi.fn().mockResolvedValue([0, 17, 0]);
    const check = createAdminLoginRateLimiter(command);
    await expect(check("203.0.113.4", "s".repeat(40))).resolves.toEqual({ allowed: false, retryAfterSeconds: 17 });
    const redisCommand = command.mock.calls[0][0];
    expect(redisCommand[0]).toBe("EVAL");
    expect(redisCommand[3]).not.toContain("203.0.113.4");
    expect(redisCommand[4]).toBe(5);
    expect(redisCommand[5]).toBe(30_000);
  });

  it("rejects unavailable or malformed shared store results", async () => {
    await expect(createAdminLoginRateLimiter(async () => { throw new Error("offline"); })("ip", "s".repeat(40))).rejects.toThrow();
    await expect(createAdminLoginRateLimiter(async () => [2, 0])("ip", "s".repeat(40))).rejects.toThrow();
  });
});
