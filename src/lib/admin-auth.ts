import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "saffready_admin";
const MAX_AGE = 60 * 60 * 12;
function secret() { const value = process.env.ADMIN_SESSION_SECRET; if (!value || value.length < 32) throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters"); return value; }
function signature(value: string) { return createHmac("sha256", secret()).update(value).digest("base64url"); }
export function verifyPassword(password: string) { const expected = process.env.ADMIN_PASSWORD; if (!expected) throw new Error("ADMIN_PASSWORD is not configured"); const a=Buffer.from(password),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b); }
export function createSession() { const payload=`${Date.now()+MAX_AGE*1000}`;return `${payload}.${signature(payload)}`; }
export function isValidSession(value?: string) { if(!value)return false;const [payload,sig]=value.split(".");if(!payload||!sig||Number(payload)<Date.now())return false;const expected=Buffer.from(signature(payload)),actual=Buffer.from(sig);return expected.length===actual.length&&timingSafeEqual(expected,actual); }
export async function hasAdminSession() { return isValidSession((await cookies()).get(COOKIE)?.value); }
export const adminCookie = { name: COOKIE, options: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: MAX_AGE } };
