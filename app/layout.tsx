import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { getSiteUrl } from "@/lib/site.ts";
import { SHARE_IMAGE_PATH, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo.ts";

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: "Tonnentag – Abfuhrtermine im Rhein-Lahn-Kreis",
    template: "%s | Tonnentag",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    title: "Tonnentag – Abfuhrtermine im Rhein-Lahn-Kreis",
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: SITE_NAME,
    locale: "de_DE",
    type: "website",
    images: [{ url: SHARE_IMAGE_PATH, width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tonnentag – Abfuhrtermine im Rhein-Lahn-Kreis",
    description: SITE_DESCRIPTION,
    images: [SHARE_IMAGE_PATH],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" className="h-full antialiased">
      <head>
        <link rel="describedby" href="/llms.txt" />
      </head>
      <body className="min-h-full flex flex-col">
        <a className="skip-link" href="#main-content">Zum Inhalt springen</a>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
