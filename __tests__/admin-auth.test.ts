import { afterEach, describe, expect, it } from "vitest";
import { createSession, isValidSession, verifyPassword } from "@/src/lib/admin-auth";

const before={password:process.env.ADMIN_PASSWORD,secret:process.env.ADMIN_SESSION_SECRET};
afterEach(()=>{if(before.password===undefined)delete process.env.ADMIN_PASSWORD;else process.env.ADMIN_PASSWORD=before.password;if(before.secret===undefined)delete process.env.ADMIN_SESSION_SECRET;else process.env.ADMIN_SESSION_SECRET=before.secret;});
describe("admin authentication primitives",()=>{
  it("signs expiring sessions and rejects changed values",()=>{process.env.ADMIN_SESSION_SECRET="x".repeat(48);const session=createSession();expect(isValidSession(session)).toBe(true);expect(isValidSession(session+"x")).toBe(false);expect(isValidSession("expired.invalid")).toBe(false);});
  it("checks configured passwords without accepting missing configuration",()=>{process.env.ADMIN_PASSWORD="correct horse battery";expect(verifyPassword("correct horse battery")).toBe(true);expect(verifyPassword("wrong")).toBe(false);delete process.env.ADMIN_PASSWORD;expect(()=>verifyPassword("anything")).toThrow("ADMIN_PASSWORD is not configured");});
});
