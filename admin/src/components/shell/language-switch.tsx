"use client";

import { Languages } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useI18n } from "@/i18n/client";
import { LOCALE_COOKIE, locales, localeSettings, switchLocalePath, type Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";

/** Remembers the choice for a year so `/` opens in this language next time. Not a secret. */
export function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** The other languages, each shown in its own language and script. */
export function useOtherLocales(): Locale[] {
  const { locale } = useI18n();
  return locales.filter((value) => value !== locale);
}

/** A button-like link to the same page in the other language. Used on the sign-in page. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { t } = useI18n();
  const pathname = usePathname() ?? "/";
  const others = useOtherLocales();
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {others.map((target) => (
        <Link
          key={target}
          href={switchLocalePath(pathname, target)}
          hrefLang={target}
          lang={target}
          onClick={() => rememberLocale(target)}
          aria-label={`${t("auth.language")}: ${localeSettings[target].nativeName}`}
          className="inline-flex min-h-control-md items-center gap-2 rounded-control border-2 border-outline-strong bg-surface px-4 text-label font-semibold text-fg hover:bg-surface-muted"
        >
          <Languages aria-hidden="true" className="size-icon" strokeWidth={2.25} />
          <span>{localeSettings[target].nativeName}</span>
        </Link>
      ))}
    </div>
  );
}
