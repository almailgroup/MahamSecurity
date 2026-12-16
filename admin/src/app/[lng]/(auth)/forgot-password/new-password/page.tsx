import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/account/auth-card";
import { getI18n } from "@/i18n/server";
import type { ResetProgress } from "@/server/actions/password-reset";
import { readSealedCookie } from "@/server/session/store";

import { NewPasswordForm } from "./new-password-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.forgot.passwordHeading") };
}

/** Forgot password, step 3 of 3: the new password. */
export default async function NewPasswordPage() {
  const { t, locale } = await getI18n();
  const progress = await readSealedCookie<ResetProgress>("reset");
  if (!progress) redirect(`/${locale}/forgot-password?reason=expired`);
  if (progress.stage !== "password") redirect(`/${locale}/forgot-password/code`);
  return (
    <AuthCard
      title={t("auth.forgot.passwordHeading")}
      intro={t("auth.forgot.passwordIntro")}
      step={t("auth.forgot.step", { step: 3 })}
    >
      <NewPasswordForm />
    </AuthCard>
  );
}
