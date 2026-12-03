import type { Metadata } from "next";
import "./globals.css";
import { AgeGate } from "@/components/age-gate";

export const metadata: Metadata = {
  metadataBase: new URL((process.env.NEXT_PUBLIC_SITE_URL || "https://saumyakapoor.com").replace(/\/$/, "")),
  title: { default: "Saumya Kapoor | Bengaluru Professional Directory", template: "%s | Saumya Kapoor" },
  description: "Browse reviewed professional and event profiles by category and Bengaluru locality. Lawful, non-sexual directory listings only.",
  applicationName: "Saumya Kapoor Directory",
  creator: "Saumya Kapoor",
  icons: { icon: "/icon.svg" },
  openGraph: {
    type: "website",
    siteName: "Saumya Kapoor",
    title: "Saumya Kapoor | Bengaluru Professional Directory",
    description: "Browse reviewed professional and event profiles by category and Bengaluru locality.",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: "Saumya Kapoor | Bengaluru Professional Directory", description: "Browse reviewed professional and event profiles by category and Bengaluru locality." },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}<AgeGate /></body>
    </html>
  );
}
