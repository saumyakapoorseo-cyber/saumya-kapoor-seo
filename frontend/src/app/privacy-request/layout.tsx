import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy Request | Saumya Kapoor", description: "Submit a request to access, correct or erase personal information.", robots: { index: false, follow: false } };
export default function PrivacyRequestLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
