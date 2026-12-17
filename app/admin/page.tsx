import AdminPanel from "@/components/AdminPanel";
import { getAdminSessionStateFromCookies } from "@/src/lib/admin-auth";
import type { Metadata } from "next";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Saff Admin", robots: { index: false, follow: false } };
export default async function AdminPage() {
  // Resolve the cookie before rendering so a refresh cannot flash the login
  // screen. Keep Redis outages distinct from an invalid or expired session.
  const sessionState = await getAdminSessionStateFromCookies();
  return <AdminPanel initialAuthenticated={sessionState === "authenticated"} initialAuthUnavailable={sessionState === "unavailable"} />;
}
