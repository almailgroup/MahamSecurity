"use client";

import { useState } from "react";

import { Select, TextField } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import { needsCountryCode } from "@/lib/identity";
import { countryOptions, defaultCountry } from "@/lib/phone";

/**
 * The one "Email or mobile number" field. When the text is a number typed without a country
 * code, a Country code choice (Kuwait +965 first) appears under it; a number with + or 00 carries
 * its own code.
 */
export function IdentityField({
  error,
  dialError,
  autoFocus,
}: {
  error?: string;
  dialError?: string;
  autoFocus?: boolean;
}) {
  const { t, locale } = useI18n();
  const [value, setValue] = useState("");
  const showCountry = needsCountryCode(value);
  return (
    <div className="flex flex-col gap-4">
      <TextField
        name="identity"
        type="text"
        label={t("welcome.identity")}
        help={t("welcome.identityHelp")}
        error={error}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        dir="ltr"
        maxLength={254}
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      {showCountry ? (
        <Select
          name="dial"
          label={t("auth.countryCode")}
          help={t("welcome.countryHelp")}
          options={countryOptions(locale)}
          defaultValue={defaultCountry.dial}
          error={dialError}
          autoComplete="tel-country-code"
        />
      ) : null}
    </div>
  );
}
