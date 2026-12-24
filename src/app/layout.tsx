import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConsentProvider } from "@/components/site/consent";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { HideOnAdmin } from "@/components/site/hide-on-admin";
import { SeasonLayer } from "@/components/season/season-layer";
import { PageTransition } from "@/components/site/page-transition";
import { SoundEffects } from "@/components/site/sound-effects";
import { ServiceWorkerRegister } from "@/components/site/sw-register";
import { Tracker } from "@/components/site/tracker";
import { VercelAnalytics } from "@/components/site/vercel-analytics";
import { JsonLd, organizationLd, softwareLd, websiteLd } from "@/lib/seo";
import { SEASON_SCRIPT } from "@/lib/season/season";
import { share } from "@/lib/share";
import { site } from "@/lib/site";
import "./globals.css";

const head = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-head", display: "swap" });
const body = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "HotTake: party games where every phone is a controller",
    template: "%s · HotTake",
  },
  description: site.description,
  applicationName: site.name,
  keywords: [...site.keywords],
  authors: [{ name: site.creator.name, url: site.creator.linkedin }],
  creator: site.creator.name,
  publisher: site.creator.name,
  category: "games",
  alternates: { canonical: "/" },
  ...share({
    path: "/",
    title: "HotTake: party games where every phone is a controller",
    description: site.shareDescription,
  }),
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: false },
  appleWebApp: { capable: true, title: site.name, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#120d0b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`dark ${head.variable} ${body.variable} ${mono.variable} antialiased`} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        {/* Picks the holiday colours before first paint; does nothing the rest of the year. */}
        <script dangerouslySetInnerHTML={{ __html: SEASON_SCRIPT }} />
        <a
          href="#main"
          className="sr-only z-[200] rounded-full bg-ember px-4 py-2 font-semibold text-[#1a120d] focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <JsonLd data={[websiteLd(), organizationLd(), softwareLd()]} />
        <ConsentProvider>
          <TooltipProvider>
            <HideOnAdmin>
              <Header />
            </HideOnAdmin>
            <main id="main">{children}</main>
            <HideOnAdmin>
              <Footer />
            </HideOnAdmin>
            <Suspense fallback={null}>
              <PageTransition />
            </Suspense>
            <HideOnAdmin>
              <Tracker />
              <SeasonLayer />
            </HideOnAdmin>
            <VercelAnalytics />
            <SoundEffects />
            <ServiceWorkerRegister />
            <Toaster theme="dark" position="bottom-center" richColors />
          </TooltipProvider>
        </ConsentProvider>
      </body>
    </html>
  );
}
