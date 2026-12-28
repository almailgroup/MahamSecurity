"use client";

import { Apple, Play } from "lucide-react";

import { buttonClasses } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";

export const GOOGLE_PLAY_URL = "https://play.google.com/store/apps/details?id=solutions.maham";

/**
 * Where guards and site supervisors get the Maham app: Google Play, and the App Store when its
 * address is set (MAHAM_APP_STORE_URL); without it, one sentence on finding the app on iPhone.
 */
export function StoreButtons({ appStoreUrl }: { appStoreUrl: string | null }) {
  const { t } = useI18n();
  const link = buttonClasses({ variant: "secondary", size: "md", className: "w-full sm:w-auto" });
  return (
    <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
      <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer" className={link}>
        <span className="inline-flex items-center gap-2">
          <Play aria-hidden="true" className="size-icon" strokeWidth={2.25} />
          <span>{t("welcome.app.googlePlay")}</span>
        </span>
      </a>
      {appStoreUrl ? (
        <a href={appStoreUrl} target="_blank" rel="noopener noreferrer" className={link}>
          <span className="inline-flex items-center gap-2">
            <Apple aria-hidden="true" className="size-icon" strokeWidth={2.25} />
            <span>{t("welcome.app.appStore")}</span>
          </span>
        </a>
      ) : (
        <p className="text-body text-fg-muted">{t("welcome.app.appStoreSearch")}</p>
      )}
    </div>
  );
}
