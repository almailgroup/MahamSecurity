"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";

import { LanguageSwitch } from "@/components/shell/language-switch";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useI18n } from "@/i18n/client";
import { isTheme, THEME_COOKIE, type Theme } from "@/lib/theme";

function readTheme(): Theme {
  if (typeof document === "undefined") return "system";
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : "system";
}

/** Light / Dark / Same as this device, applied at once and remembered for a year on this device. */
export function AppearanceChoice() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<Theme>(readTheme);
  const choose = (value: string) => {
    if (!isTheme(value)) return;
    setTheme(value);
    if (value === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = value;
    document.cookie = `${THEME_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SegmentedChoice
          name="theme"
          legend={t("account.appearance.theme")}
          value={theme}
          onValueChange={choose}
          options={[
            { value: "light", label: t("account.appearance.light"), icon: Sun },
            { value: "dark", label: t("account.appearance.dark"), icon: Moon },
            { value: "system", label: t("account.appearance.system"), icon: Monitor },
          ]}
        />
        <p className="text-caption text-fg-muted">{t("account.appearance.systemHelp")}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-label font-medium text-fg">{t("account.appearance.language")}</p>
        <LanguageSwitch />
      </div>
    </div>
  );
}
