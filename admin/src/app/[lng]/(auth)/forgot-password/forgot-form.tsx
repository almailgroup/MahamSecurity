"use client";

import { ArrowLeft, Send } from "lucide-react";

import { FormProblem } from "@/components/account/form-problem";
import { Button, ButtonLink } from "@/components/ui/button";
import { IdentityField } from "@/components/welcome/identity-field";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { useServerForm } from "@/lib/use-server-form";
import { startPasswordReset } from "@/server/actions/password-reset";

import { identityOnlySchema } from "../login/login-schema";

/** Step 1 of forgot password: the same "Email or mobile number" field as sign-in. */
export function ForgotForm({ expired }: { expired: boolean }) {
  const { t, locale } = useI18n();
  const form = useServerForm(identityOnlySchema);
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit((values) => startPasswordReset(values))}
    >
      <FormProblem problem={expired ? { kind: "message", message: t("auth.forgot.expired") } : null} />
      <IdentityField error={form.fieldError("identity")} dialError={form.fieldError("dial")} autoFocus />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <div className="flex flex-col gap-3">
        <Button type="submit" size="lg" icon={Send} flipIconInRtl fullWidth busy={form.pending}>
          {t("auth.forgot.sendCode")}
        </Button>
        <ButtonLink
          href={localizePath(locale, "/login")}
          variant="secondary"
          size="lg"
          icon={ArrowLeft}
          flipIconInRtl
          fullWidth
        >
          {t("common.backToSignIn")}
        </ButtonLink>
      </div>
    </form>
  );
}
