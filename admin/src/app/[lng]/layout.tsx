import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import "../globals.css";

import { ToastProvider } from "@/components/ui/toast";
import { I18nProvider } from "@/i18n/client";
import { isLocale, locales, localeSettings } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getTranslator } from "@/i18n/server";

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
    { media: "(prefers-color-scheme: dark)", color: "#1e1e1e" },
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
  return (
    <html lang={lng} dir={localeSettings[lng].dir}>
      <body>
        <I18nProvider locale={lng} messages={getDictionary(lng)}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
