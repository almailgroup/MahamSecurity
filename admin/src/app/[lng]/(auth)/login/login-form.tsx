"use client";

import { LogIn } from "lucide-react";

import { Button, ButtonLink } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/fields";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";
import { useFormCheck } from "@/lib/form-check";

import { loginSchema } from "./login-schema";

/** Sign-in form. For now it only checks the fields; signing in comes with the API client. */
export function LoginForm() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const form = useFormCheck(loginSchema);
  const errorText = (name: string) => {
    const key = form.error(name);
    return key ? t(key) : undefined;
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onChange={form.handleChange}
      onSubmit={form.handleSubmit(() => {
        toast.info(t("auth.notConnected"));
      })}
    >
      <TextField
        name="email"
        type="email"
        label={t("auth.email")}
        autoComplete="username"
        inputMode="email"
        spellCheck={false}
        dir="ltr"
        error={errorText("email")}
      />
      <PasswordField
        name="password"
        label={t("auth.password")}
        autoComplete="current-password"
        dir="ltr"
        error={errorText("password")}
      />
      <Button type="submit" size="lg" icon={LogIn} flipIconInRtl fullWidth>
        {t("auth.signIn")}
      </Button>
      <div className="flex justify-center">
        <ButtonLink href={localizePath(locale, "/forgot-password")} variant="ghost" size="md">
          {t("auth.forgotPassword")}
        </ButtonLink>
      </div>
    </form>
  );
}
