import { NextResponse } from "next/server";
import { adminCookie, createSession, getAdminSessionFromRequest, revokeAdminSession, verifyPassword } from "@/src/lib/admin-auth";
import { checkAdminLoginRateLimit } from "@/src/lib/admin-rate-limit";
import { SecurityStoreUnavailableError } from "@/src/lib/admin-security-store";
import { isSameOriginMutation } from "@/src/lib/request-origin";

const safe = (body: Record<string, unknown>, status: number, headers?: HeadersInit) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...Object.fromEntries(new Headers(headers).entries()) } });

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return safe({ error: "Invalid request origin" }, 403);
  const rawLength = request.headers.get("content-length");
  if (rawLength && (!/^\d+$/.test(rawLength) || Number(rawLength) > 4096)) return safe({ error: "Invalid request" }, Number(rawLength) > 4096 ? 413 : 400);
  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return safe({ error: "Invalid request" }, 400);
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 4096) { await reader.cancel(); return safe({ error: "Invalid request" }, 413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch { return safe({ error: "Invalid request" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as {password?: unknown}).password !== "string" || Buffer.byteLength((body as {password: string}).password) > 2048) return safe({ error: "Invalid request" }, 400);

  try {
    const limit = await checkAdminLoginRateLimit(request);
    if (!limit.allowed) return safe({ error: "Too many login attempts. Try again shortly." }, 429, { "Retry-After": String(Math.max(1, limit.retryAfterSeconds)) });
    const password = (body as {password: string}).password;
    if (!verifyPassword(password)) return safe({ error: "Incorrect password" }, 401);
    await revokeAdminSession(await getAdminSessionFromRequest(request));
    const response = safe({ ok: true }, 200);
    response.cookies.set(adminCookie.name, createSession(), adminCookie.options);
    return response;
  } catch (error) {
    if (!(error instanceof SecurityStoreUnavailableError)) console.error(JSON.stringify({ event: "admin_login_unavailable" }));
    return safe({ error: "Admin authentication is temporarily unavailable" }, 503);
  }
}
