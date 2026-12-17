import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SecurityStoreUnavailableError, securityStoreCommand } from "@/src/lib/admin-security-store";

const COOKIE = "saffready_admin";
const MAX_AGE = 60 * 60 * 12;
function secret() { const value = process.env.ADMIN_SESSION_SECRET; if (!value || value.length < 32) throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters"); return value; }
function signature(value: string) { return createHmac("sha256", secret()).update(value).digest("base64url"); }
export function verifyPassword(password: string) { const expected = process.env.ADMIN_PASSWORD; if (!expected) throw new Error("ADMIN_PASSWORD is not configured"); const a=Buffer.from(password),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b); }
export function createSession(now = Date.now()) { const payload=`v1.${now}.${now+MAX_AGE*1000}.${randomBytes(24).toString("base64url")}`;return `${payload}.${signature(payload)}`; }
export function isValidSession(value?: string, now = Date.now()) {
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 5 || parts[0] !== "v1" || !/^\d+$/.test(parts[1]) || !/^\d+$/.test(parts[2]) || !/^[A-Za-z0-9_-]{32}$/.test(parts[3])) return false;
  const issued = Number(parts[1]), expires = Number(parts[2]), payload = parts.slice(0, 4).join(".");
  if (!Number.isSafeInteger(issued) || !Number.isSafeInteger(expires) || issued > now + 60_000 || expires <= now || expires - issued !== MAX_AGE * 1000) return false;
  try { const expected=Buffer.from(signature(payload)),actual=Buffer.from(parts[4]);return expected.length===actual.length&&timingSafeEqual(expected,actual); } catch { return false; }
}
function cookieValue(header: string | null) { const item=header?.split(";").map((part)=>part.trim()).find((part)=>part.startsWith(`${COOKIE}=`));return item ? decodeURIComponent(item.slice(COOKIE.length+1)) : undefined; }
export async function isAdminSessionActive(value?: string, isRevoked: (session: string) => Promise<boolean> = async (session) => Boolean(await securityStoreCommand(["GET", revocationKey(session)]))) {
  if (!isValidSession(value)) return false;
  return !(await isRevoked(value!));
}
export type AdminSessionState = "authenticated" | "unauthenticated" | "unavailable";
export async function getAdminSessionState(value?: string, isRevoked?: (session: string) => Promise<boolean>, now = Date.now()): Promise<AdminSessionState> {
  if (!isValidSession(value, now)) return "unauthenticated";
  try {
    const revoked = isRevoked ? await isRevoked(value!) : Boolean(await securityStoreCommand(["GET", revocationKey(value!)]));
    return revoked ? "unauthenticated" : "authenticated";
  } catch (error) {
    if (error instanceof SecurityStoreUnavailableError) return "unavailable";
    throw error;
  }
}
export async function getAdminSessionFromRequest(request: Request) { return cookieValue(request.headers.get("cookie")); }
export async function revokeAdminSession(value?: string) {
  if (!value || !isValidSession(value)) return;
  const expires=Number(value.split(".")[2]);
  const tokenDigest=createHmac("sha256",secret()).update(`saffready-admin-session:${value}`).digest("hex");
  await securityStoreCommand(["SET",`saffready:security:v1:revoked:${tokenDigest}`,"1","EX",Math.max(1,Math.ceil((expires-Date.now())/1000))]);
}
function revocationKey(value: string) { const digest=createHmac("sha256",secret()).update(`saffready-admin-session:${value}`).digest("hex");return `saffready:security:v1:revoked:${digest}`; }
export async function hasAdminSession() { return isAdminSessionActive((await cookies()).get(COOKIE)?.value); }
export async function getAdminSessionStateFromCookies(): Promise<AdminSessionState> {
  return getAdminSessionState((await cookies()).get(COOKIE)?.value);
}
export const adminCookie = { name: COOKIE, options: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: MAX_AGE } };
