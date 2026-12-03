import type { Metadata } from "next";
import { AdminSessionActions } from "@/components/admin-session-actions";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, noarchive: true },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <><AdminSessionActions />{children}</>;
}
