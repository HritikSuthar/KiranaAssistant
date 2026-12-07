import type { Metadata, Viewport } from "next";
import { getServerLanguage } from "@/lib/i18n/server";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import "./globals.css";

function getMetadataBase(): URL {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return new URL(process.env.NEXT_PUBLIC_APP_URL);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    default: "Kirana Saathi — Billing, Stock & Udhaar Khata for Kirana Shops",
    template: "%s | Kirana Saathi",
  },
  description:
    "Mobile-first billing, inventory management, digital udhaar khata with WhatsApp sharing, and reorder forecasting for Indian kirana shop owners.",
  applicationName: "Kirana Saathi",
  keywords: [
    "kirana store billing",
    "udhaar khata app",
    "kirana inventory",
    "whatsapp bill kirana",
    "indian shop pos",
  ],
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kirana Saathi",
  },
  openGraph: {
    type: "website",
    siteName: "Kirana Saathi",
    title: "Kirana Saathi — Run Your Kirana Shop Faster From Your Phone",
    description:
      "Fast cash & udhaar billing, automatic stock tracking, WhatsApp bill & reminder sharing, and smart reorder suggestions.",
  },
  twitter: {
    card: "summary",
    title: "Kirana Saathi — Billing, Stock & Udhaar Khata",
    description:
      "Mobile-first assistant for Indian kirana shop owners.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#047857",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialLanguage = await getServerLanguage();

  return (
    <html lang={initialLanguage}>
      <body className="min-h-dvh bg-slate-50 text-slate-900 antialiased">
        <LanguageProvider initialLanguage={initialLanguage}>
          <PwaRegister />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
