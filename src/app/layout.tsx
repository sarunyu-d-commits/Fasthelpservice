import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import { Suspense } from "react";
import { AuthErrorNotice } from "@/components/auth-error-notice";
import { AuthProvider } from "@/components/auth-provider";
import { BottomNav } from "@/components/bottom-nav";
import { PwaRegister } from "@/components/pwa-register";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const notoThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  variable: "--font-noto-thai",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const appTitle = "FastHelp - ?????????????????????????????";
const appDescription =
  "????????????????????????????? ???????? ?????? ????? ??????????? ??????? ???????????? ????????????????";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: appTitle,
    template: "%s | FastHelp",
  },
  description: appDescription,
  applicationName: "FastHelp",
  manifest: "/manifest.webmanifest",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: appUrl,
    siteName: "FastHelp",
    title: appTitle,
    description: appDescription,
    images: [
      {
        url: "/icons/icon.svg",
        width: 512,
        height: 512,
        alt: "FastHelp",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: appTitle,
    description: appDescription,
    images: ["/icons/icon.svg"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FastHelp",
  },
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#1d4ed8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" className={`${notoThai.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <AuthProvider>
          <div className="relative flex min-h-dvh w-full flex-col">
            <a href="#main-content" className="skip-link">
              ????????????????????
            </a>
            <Suspense fallback={null}>
              <AuthErrorNotice />
            </Suspense>
            <SiteHeader />
            <main id="main-content" tabIndex={-1} className="flex-1 pb-28 md:pb-10">{children}</main>
            <BottomNav />
          </div>
          <PwaRegister />
        </AuthProvider>
      </body>
    </html>
  );
}
