"use client";

import { ArrowLeft, AtSign, Send, Smartphone } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { useServerForm } from "@/lib/use-server-form";
import { startPasswordReset } from "@/server/actions/password-reset";

import { emailOnlySchema, mobileOnlySchema } from "../login/login-schema";

export function ForgotForm({ expired }: { expired: boolean }) {
  const { t, locale } = useI18n();
  const [method, setMethod] = useState<"email" | "mobile">("email");
  const form = useServerForm(method === "email" ? emailOnlySchema : mobileOnlySchema);
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.submit((values) => startPasswordReset({ ...values, method }))}
    >
      <FormProblem problem={expired ? { kind: "message", message: t("auth.forgot.expired") } : null} />
      <SegmentedChoice
        name="method"
        legend={t("auth.forgot.sendWith")}
        value={method}
        onValueChange={(value) => {
          form.setProblem(null);
          setMethod(value === "mobile" ? "mobile" : "email");
        }}
        options={[
          { value: "email", label: t("auth.useEmail"), icon: AtSign },
          { value: "mobile", label: t("auth.useMobile"), icon: Smartphone },
        ]}
      />
      {method === "email" ? (
        <TextField
          key="email"
          name="email"
          type="email"
          label={t("auth.email")}
          autoComplete="username"
          inputMode="email"
          spellCheck={false}
          dir="ltr"
          error={form.fieldError("email")}
        />
      ) : (
        <MobileFields
          key="mobile"
          label={t("auth.mobile")}
          dialError={form.fieldError("dial")}
          mobileError={form.fieldError("mobile")}
        />
      )}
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
