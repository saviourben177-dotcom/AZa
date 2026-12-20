import type { Metadata, Viewport } from "next";
import { Sora, Manrope, Inter } from "next/font/google";
import "./globals.css";
import PushNotificationsMount from "@/components/push-notifications-mount";
import DeepLinkMount from "@/components/deep-link-mount";
import PushPermissionBanner from "@/components/push-permission-banner";
import UpdateRequiredBanner from "@/components/update-required-banner";
import ServiceWorkerRegister from "@/components/sw-register";
import DailyCheckinMount from "@/components/daily-checkin-mount";
import ThemeInit from "@/components/theme-init";
import { Toaster } from "sonner";

const sora = Sora({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aza — Opportunities, ideas and tools for young African founders",
  description:
    "Find scholarships, grants, hackathons, fellowships, internships, competitions and gigs. Curator-verified prices and businesses, built out of Nigeria for opportunity-seekers everywhere.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0C0B" },
  ],
};

// Reads localStorage synchronously before paint so the correct theme
// attribute is set before first render (prevents a light->dark flash).
// Kept as a plain string so it works identically in a static HTML
// export with no server involved.
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var t = window.localStorage.getItem("aza-theme");
    if (t !== "light" && t !== "dark") t = "light";
    document.documentElement.setAttribute("data-theme", t);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sora.variable} ${manrope.variable} ${inter.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeInit />
        <ServiceWorkerRegister />
        <PushNotificationsMount />
        <DeepLinkMount />
        <UpdateRequiredBanner />
        <PushPermissionBanner />
        <DailyCheckinMount />
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
