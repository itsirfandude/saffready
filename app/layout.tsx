import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { PreferencesProvider } from "@/components/PreferencesProvider";
import { InstallPromptProvider } from "@/components/InstallPromptProvider";
import { THEME_COLORS, THEME_OPTIONS } from "@/src/lib/theme";
import { INSTALL_PROMPT_BOOTSTRAP } from "@/src/lib/install-prompt";

const inter = localFont({
  src: "../public/fonts/inter-latin.woff2",
  variable: "--font-ui",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
});

const notoSansTamil = localFont({
  src: "../public/fonts/noto-sans-tamil-tamil.woff2",
  variable: "--font-tamil",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
});

const amiri = localFont({
  src: "../public/fonts/amiri-arabic.woff2",
  variable: "--font-arabic",
  weight: "400",
  style: "normal",
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  metadataBase: new URL("https://saffready.vercel.app"),
  title: "Saff · Find your next Jamaat.",
  description: "Find prayer times and nearby masjids across Coimbatore with Saff.",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Saff" },
  openGraph: {
    type: "website",
    url: "https://saffready.vercel.app",
    siteName: "Saff",
    title: "Saff · Find your next Jamaat.",
    description: "Find prayer times and nearby masjids across Coimbatore with Saff.",
    images: [{ url: "/icons/icon-512x512.png", width: 512, height: 512, alt: "Saff mihrab and worshippers icon" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Saff · Find your next Jamaat.",
    description: "Find prayer times and nearby masjids across Coimbatore with Saff.",
    images: [{ url: "/icons/icon-512x512.png", alt: "Saff mihrab and worshippers icon" }],
  },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#050505" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const themeScript = `(() => { try { const saved = localStorage.getItem('masjid-theme'); const language = localStorage.getItem('saffready-language'); const validThemes = ${JSON.stringify(THEME_OPTIONS.map(([theme]) => theme))}; const theme = validThemes.includes(saved) ? saved : 'night-blue'; document.documentElement.dataset.theme = theme; document.documentElement.lang = language === 'ta' ? 'ta' : 'en'; const colors = ${JSON.stringify(THEME_COLORS)}; const color = colors[theme] || colors.classic; let colorMeta = document.querySelector('meta[name="theme-color"]'); if (!colorMeta) { colorMeta = document.createElement('meta'); colorMeta.setAttribute('name', 'theme-color'); document.head.appendChild(colorMeta); } colorMeta.setAttribute('content', color); const dark = ['dark', 'night-blue', 'emerald', 'contrast'].includes(theme); let statusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]'); if (!statusMeta) { statusMeta = document.createElement('meta'); statusMeta.setAttribute('name', 'apple-mobile-web-app-status-bar-style'); document.head.appendChild(statusMeta); } statusMeta.setAttribute('content', dark ? 'black-translucent' : 'default'); } catch (_) {} })()`;
  return <html lang="en" suppressHydrationWarning><head><Script id="theme-initialization" strategy="beforeInteractive">{themeScript}</Script><Script id="pwa-install-bootstrap" strategy="beforeInteractive">{INSTALL_PROMPT_BOOTSTRAP}</Script></head><body className={`${inter.variable} ${notoSansTamil.variable} ${amiri.variable}`}><PreferencesProvider><InstallPromptProvider>{children}</InstallPromptProvider></PreferencesProvider></body></html>;
}
