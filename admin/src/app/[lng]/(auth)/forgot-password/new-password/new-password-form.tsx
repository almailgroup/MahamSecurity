"use client";

import { Save } from "lucide-react";

import { FormProblem } from "@/components/account/form-problem";
import { NewPasswordFields } from "@/components/account/new-password-fields";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { newPasswordSchema } from "@/lib/password-schema";
import { useServerForm } from "@/lib/use-server-form";
import { saveNewPassword } from "@/server/actions/password-reset";

export function NewPasswordForm() {
  const { t } = useI18n();
  const form = useServerForm(newPasswordSchema);
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit((values) => saveNewPassword(values))}
    >
      <NewPasswordFields
        autoFocus
        error={form.fieldError("newPassword")}
        confirmError={form.fieldError("confirmPassword")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <Button type="submit" size="lg" icon={Save} fullWidth busy={form.pending}>
        {t("auth.forgot.savePassword")}
      </Button>
    </form>
  );
}
