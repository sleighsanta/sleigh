import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { JsonLd } from "@/components/site/JsonLd";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Motion } from "@/components/site/Motion";
import { NightScene } from "@/components/scene/NightScene";
import { MOTION_BOOT } from "@/lib/motionBoot";
import { WalletModalProvider } from "@/components/wallet/WalletButton";
import { WalletProvider } from "@/components/wallet/WalletProvider";
import { BRAND, DOMAIN_LIVE } from "@/config/brand";
import { HOME_DESCRIPTION, HOME_TITLE, siteLd } from "@/lib/seo";

// Self-hosted, SIL Open Font License (src/fonts/OFL-*.txt). Quicksand = body/UI, Instrument Serif = display, Gloock = gold
// heading, Edu TAS Beginner = postcard handwriting. Mono is the system ui-monospace stack.
const quicksand = localFont({ src: [{ path: "../fonts/quicksand-latin-wght.woff2", weight: "300 700", style: "normal" }], variable: "--font-quicksand", display: "swap" });
const iserif = localFont({ src: [{ path: "../fonts/instrument-serif-latin-400.woff2", weight: "400", style: "normal" }], variable: "--font-iserif", display: "swap" });
const gloock = localFont({ src: [{ path: "../fonts/gloock-latin-400.woff2", weight: "400", style: "normal" }], variable: "--font-gloock", display: "swap" });
const edu = localFont({ src: [{ path: "../fonts/edu-tas-beginner-latin-wght.woff2", weight: "400 700", style: "normal" }], variable: "--font-edu", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  title: { default: HOME_TITLE, template: `%s | ${BRAND.name}` },
  description: HOME_DESCRIPTION,
  applicationName: BRAND.name,
  icons: { icon: [{ url: "/favicon.ico?v=535a3481", sizes: "48x48" }, { url: "/icon.png", type: "image/png", sizes: "192x192" }], apple: "/apple-icon.png" },
  ...(DOMAIN_LIVE ? {} : { robots: { index: false, follow: true } }),
};

export const viewport: Viewport = { themeColor: "#01193e", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${quicksand.variable} ${iserif.variable} ${gloock.variable} ${edu.variable}`} suppressHydrationWarning>
      <head>
        {/* Motion gate before first paint (skipped under reduced motion); see components/site/Motion.tsx */}
        <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      </head>
      <body>
        <a className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded focus:rounded-full focus:bg-[var(--color-frost)] focus:px-4 focus:py-2 focus:text-[#0a0a0a]" href="#main">
          Skip to content
        </a>
        <JsonLd data={siteLd} />
        <WalletProvider>
          <WalletModalProvider>
            <div className="sc-fixed" aria-hidden="true">
              <NightScene />
              <div className="sc-dim" />
            </div>
            <SiteHeader />
            <main id="main" className="sl-page">
              {children}
            </main>
            <SiteFooter />
            <Motion />
          </WalletModalProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
