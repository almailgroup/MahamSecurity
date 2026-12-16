"use client";

import { KeyRound } from "lucide-react";

import { FormProblem } from "@/components/account/form-problem";
import { NewPasswordFields } from "@/components/account/new-password-fields";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/fields";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { changePasswordSchema } from "@/lib/password-schema";
import { useServerForm } from "@/lib/use-server-form";
import { changeOwnPassword } from "@/server/actions/security";

export function ChangePasswordForm() {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(changePasswordSchema);
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => changeOwnPassword(values),
        (result, element) => {
          element.reset();
          toast.success(result.message ?? t("account.ownPassword.saved"));
        },
      )}
    >
      <PasswordField
        name="currentPassword"
        label={t("password.current")}
        autoComplete="current-password"
        dir="ltr"
        error={form.fieldError("currentPassword")}
      />
      <NewPasswordFields error={form.fieldError("newPassword")} confirmError={form.fieldError("confirmPassword")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <Button type="submit" size="lg" icon={KeyRound} fullWidth busy={form.pending}>
        {t("account.ownPassword.save")}
      </Button>
    </form>
  );
}
