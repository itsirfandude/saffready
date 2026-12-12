import { NextResponse } from "next/server";
import { adminCookie, getAdminSessionFromRequest, revokeAdminSession } from "@/src/lib/admin-auth";
import { isSameOriginMutation } from "@/src/lib/request-origin";
import { SecurityStoreUnavailableError } from "@/src/lib/admin-security-store";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try { await revokeAdminSession(await getAdminSessionFromRequest(request)); }
  catch (error) {
    if (!(error instanceof SecurityStoreUnavailableError)) console.error(JSON.stringify({ event: "admin_logout_unavailable" }));
    const response = NextResponse.json({ error: "Admin session could not be revoked" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    response.cookies.set(adminCookie.name, "", { ...adminCookie.options, maxAge: 0 });
    return response;
  }
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(adminCookie.name, "", { ...adminCookie.options, maxAge: 0 });
  return response;
}
