"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export function AdminSessionActions() {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (pathname === "/admin/login" || !pathname.startsWith("/admin")) return null;

  async function signOut() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error("Could not end the administrator session. Please try again.");
      router.replace("/admin/login");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign out. Please try again.");
    } finally { setBusy(false); }
  }

  return <div className="admin-session-bar"><span role="status">{error}</span><button type="button" className="text-action" disabled={busy} onClick={signOut}>{busy ? "Signing out…" : "Sign out"}</button></div>;
}
