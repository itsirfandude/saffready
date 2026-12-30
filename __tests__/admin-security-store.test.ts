import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSecurityStoreConfigurationIssue, SecurityStoreConfigurationError, SecurityStoreUnavailableError, securityStoreCommand } from "@/src/lib/admin-security-store";

const keys = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"] as const;

beforeEach(() => {
  for (const key of keys) delete process.env[key];
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of keys) delete process.env[key];
});

describe("shared admin security store configuration", () => {
  it("classifies missing and malformed settings as configuration errors", async () => {
    expect(getSecurityStoreConfigurationIssue()).toBe("missing");
    await expect(securityStoreCommand(["PING"])).rejects.toBeInstanceOf(SecurityStoreConfigurationError);

    process.env.UPSTASH_REDIS_REST_URL = "http://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    expect(getSecurityStoreConfigurationIssue()).toBe("invalid");
    await expect(securityStoreCommand(["PING"])).rejects.toBeInstanceOf(SecurityStoreConfigurationError);
  });

  it("keeps a configured Redis outage distinct and never includes secrets in logs", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "private-test-token";
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("response included private-test-token")));

    await expect(securityStoreCommand(["PING"])).rejects.toBeInstanceOf(SecurityStoreUnavailableError);
    expect(errorLog).toHaveBeenCalledWith(JSON.stringify({ event: "admin_security_store_unavailable" }));
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("private-test-token");
  });
});
