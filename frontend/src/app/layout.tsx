import type { Metadata } from "next";
import "./globals.css";

import { AuthProvider } from "@/lib/auth-context";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "IsItBrand",
  title: "IsItBrand — Find a name that feels like yours",
  description:
    "Check username formats across YouTube, Instagram, X, and GitHub. Start exploring a brand name without creating an account.",
  openGraph: {
    siteName: "IsItBrand",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
