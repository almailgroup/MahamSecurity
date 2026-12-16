"use client";

import { useState } from "react";

import { PasswordField } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";

import { PasswordChecklist } from "./password-checklist";

/** New password with the live rules checklist under it, then the confirmation. */
export function NewPasswordFields({
  error,
  confirmError,
  names = { password: "newPassword", confirm: "confirmPassword" },
  autoFocus,
}: {
  error?: string;
  confirmError?: string;
  names?: { password: string; confirm: string };
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState("");
  return (
    <>
      <div className="flex flex-col gap-3">
        <PasswordField
          name={names.password}
          label={t("password.new")}
          autoComplete="new-password"
          dir="ltr"
          maxLength={20}
          autoFocus={autoFocus}
          error={error}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <PasswordChecklist value={value} />
      </div>
      <PasswordField
        name={names.confirm}
        label={t("password.confirm")}
        autoComplete="new-password"
        dir="ltr"
        maxLength={20}
        error={confirmError}
      />
    </>
  );
}
