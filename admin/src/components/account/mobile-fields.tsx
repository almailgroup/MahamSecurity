"use client";

import { Select, TextField } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import { countryOptions, defaultCountry } from "@/lib/phone";

/** Country code (Kuwait +965 first) and the number, side by side on wide screens. */
export function MobileFields({
  label,
  dialError,
  mobileError,
  defaultDial = defaultCountry.dial,
  defaultDigits,
  autoFocus,
}: {
  label: string;
  dialError?: string;
  mobileError?: string;
  defaultDial?: string;
  defaultDigits?: string;
  autoFocus?: boolean;
}) {
  const { t, locale } = useI18n();
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-start">
      <Select
        name="dial"
        label={t("auth.countryCode")}
        options={countryOptions(locale, defaultDial)}
        defaultValue={defaultDial}
        error={dialError}
        autoComplete="tel-country-code"
      />
      <TextField
        name="mobile"
        type="tel"
        label={label}
        help={t("auth.mobileHelp")}
        error={mobileError}
        inputMode="tel"
        autoComplete="tel-national"
        dir="ltr"
        maxLength={20}
        defaultValue={defaultDigits}
        autoFocus={autoFocus}
      />
    </div>
  );
}
