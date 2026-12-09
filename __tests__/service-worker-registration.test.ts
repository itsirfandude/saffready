import { describe, expect, it, vi } from "vitest";
import { registerSaffReadyServiceWorker } from "@/src/lib/service-worker-registration";

describe("SaffReady service worker registration", () => {
  it("registers the root-scoped worker used by the PWA", async () => {
    const registration = {} as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(registration);
    await expect(registerSaffReadyServiceWorker({ register })).resolves.toBe(registration);
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
  });

  it("reports registration failures and resolves safely for unsupported install UX", async () => {
    const failure = new Error("registration failed");
    const onFailure = vi.fn();
    const result = await registerSaffReadyServiceWorker({ register: vi.fn().mockRejectedValue(failure) }, onFailure);
    expect(result).toBeNull();
    expect(onFailure).toHaveBeenCalledWith(failure);
  });
});
