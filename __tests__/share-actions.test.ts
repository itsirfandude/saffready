import { describe, expect, it } from "vitest";
import { appSharePayload } from "@/components/ShareActions";

describe("share payloads", () => {
  it("puts the app link in the URL field only once", () => {
    const url = "https://saffready.com";
    const payload = appSharePayload(url);
    expect(payload.url).toBe(url);
    expect(payload.text).not.toContain(url);
  });
});
