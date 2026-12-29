import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from "next/font/google";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import "../globals.css";

import { ToastProvider } from "@/components/ui/toast";
import { I18nProvider } from "@/i18n/client";
import { isLocale, locales, localeSettings } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getTranslator } from "@/i18n/server";
import { isTheme, THEME_COOKIE } from "@/lib/theme";

/*
 * One font family for both languages, served from this site (next/font downloads it at build time,
 * so pages never call Google). Latin letters and digits come from Plex Sans, Arabic from Plex Sans
 * Arabic; the device's own fonts stay as the fallback in globals.css.
 */
const plexSans = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-plex" });
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plex-arabic",
});

export function generateStaticParams() {
  return locales.map((lng) => ({ lng }));
}

export async function generateMetadata({ params }: { params: Promise<{ lng: string }> }): Promise<Metadata> {
  const { lng } = await params;
  if (!isLocale(lng)) return {};
  const { t } = getTranslator(lng);
  return {
    title: { default: t("app.name"), template: `%s · ${t("app.shortName")}` },
    description: t("pages.login.description"),
    applicationName: t("app.name"),
    icons: { icon: "/maham-icon.png", apple: "/maham-icon.png" },
    // An admin panel: keep it out of search engines.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0f1c" },
  ],
};

/** Root layout: one per language, so <html lang dir> is right from the first byte. */
export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  if (!isLocale(lng)) notFound();
  // Light or Dark chosen in Profile; without a choice the device decides (CSS media query).
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  const dataTheme = isTheme(theme) && theme !== "system" ? theme : undefined;
  return (
    <html
      lang={lng}
      dir={localeSettings[lng].dir}
      data-theme={dataTheme}
      className={`${plexSans.variable} ${plexArabic.variable}`}
    >
      <body>
        <I18nProvider locale={lng} messages={getDictionary(lng)}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
