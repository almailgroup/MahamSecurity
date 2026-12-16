import type { Metadata } from "next";

import { AuthCard } from "@/components/account/auth-card";
import { getI18n } from "@/i18n/server";

import { ForgotForm } from "./forgot-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.forgotPassword.title") };
}

/** Forgot password, step 1 of 3: where to send the code. */
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { t } = await getI18n();
  const { reason } = await searchParams;
  return (
    <AuthCard title={t("auth.forgot.heading")} intro={t("auth.forgot.intro")} step={t("auth.forgot.step", { step: 1 })}>
      <ForgotForm expired={reason === "expired"} />
    </AuthCard>
  );
}
