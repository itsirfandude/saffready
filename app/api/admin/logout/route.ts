import { NextResponse } from "next/server";
import { adminCookie, getAdminSessionFromRequest, revokeAdminSession } from "@/src/lib/admin-auth";
import { isSameOriginMutation } from "@/src/lib/request-origin";
import { SecurityStoreUnavailableError } from "@/src/lib/admin-security-store";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try { await revokeAdminSession(await getAdminSessionFromRequest(request)); }
  catch (error) {
    if (!(error instanceof SecurityStoreUnavailableError)) console.error(JSON.stringify({ event: "admin_logout_unavailable" }));
    // Keep the cookie until revocation succeeds; clearing it locally would
    // strand a still-valid token if Redis did not record the revocation.
    return NextResponse.json({ error: "Admin session could not be revoked. Retry when the security store is available." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(adminCookie.name, "", { ...adminCookie.options, maxAge: 0 });
  return response;
}
