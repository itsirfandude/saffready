import { afterEach, describe, expect, it } from "vitest";
import { createSession, isAdminSessionActive, isValidSession, verifyPassword } from "@/src/lib/admin-auth";

const before={password:process.env.ADMIN_PASSWORD,secret:process.env.ADMIN_SESSION_SECRET};
afterEach(()=>{if(before.password===undefined)delete process.env.ADMIN_PASSWORD;else process.env.ADMIN_PASSWORD=before.password;if(before.secret===undefined)delete process.env.ADMIN_SESSION_SECRET;else process.env.ADMIN_SESSION_SECRET=before.secret;});
describe("admin authentication primitives",()=>{
  it("signs unique expiring sessions and rejects changed or expired values",()=>{process.env.ADMIN_SESSION_SECRET="x".repeat(48);const now=Date.now(),session=createSession(now),rotated=createSession(now);expect(session).not.toBe(rotated);expect(isValidSession(session,now+1)).toBe(true);expect(isValidSession(session+"x",now)).toBe(false);expect(isValidSession(session,now+12*60*60*1000)).toBe(false);});
  it("checks revocation status and fails closed when status cannot be checked",async()=>{process.env.ADMIN_SESSION_SECRET="x".repeat(48);const session=createSession();await expect(isAdminSessionActive(session,async()=>false)).resolves.toBe(true);await expect(isAdminSessionActive(session,async()=>true)).resolves.toBe(false);await expect(isAdminSessionActive(session,async()=>{throw new Error("offline");})).rejects.toThrow("offline");});
  it("checks configured passwords without accepting missing configuration",()=>{process.env.ADMIN_PASSWORD="correct horse battery";expect(verifyPassword("correct horse battery")).toBe(true);expect(verifyPassword("wrong")).toBe(false);delete process.env.ADMIN_PASSWORD;expect(()=>verifyPassword("anything")).toThrow("ADMIN_PASSWORD is not configured");});
});
