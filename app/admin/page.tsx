import AdminPanel from "@/components/AdminPanel";
import { hasAdminSession } from "@/src/lib/admin-auth";
import type { Metadata } from "next";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "SaffReady Admin", robots: { index: false, follow: false } };
export default async function AdminPage() {
  // Validate the signed cookie on the server so a refresh never renders the
  // login form before the client can restore an existing session.
  const initialAuthenticated = await hasAdminSession();
  return <AdminPanel initialAuthenticated={initialAuthenticated} />;
}
