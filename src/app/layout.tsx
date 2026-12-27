import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/toaster";
import { BRAND, getSiteUrl } from "@/lib/brand";
import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-heading",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${BRAND.appName} - Real-Time AI Video Avatar Interviewer`,
    template: `%s | ${BRAND.appName}`,
  },
  description: BRAND.tagline,
  keywords: [
    "AI interview platform",
    "AI video avatar interviewer",
    "real-time video interview",
    "AI voice interview",
    "interview platform",
    "structured interviews",
    "video interviews",
    "automated interviews",
    "interview automation",
    "candidate screening",
    "technical interview evaluation",
    "interview analytics",
    "live technical evaluation",
  ],
  alternates: {
    canonical: siteUrl,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: BRAND.appName,
    title: `${BRAND.appName} - Real-Time AI Video Avatar Interviewer`,
    description: BRAND.tagline,
    url: siteUrl,
    images: [
      {
        url: `${siteUrl}/images/marketing/hero-screenshots.webp`,
        width: 1920,
        height: 960,
        alt: `${BRAND.appName} — Real-Time AI Video Avatar Interviewer`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.appName} - Real-Time AI Video Avatar Interviewer`,
    description: BRAND.tagline,
    images: [`${siteUrl}/images/marketing/hero-screenshots.webp`],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className={inter.className}>
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
