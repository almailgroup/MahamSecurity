import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/account/auth-card";
import { getI18n } from "@/i18n/server";
import type { ResetProgress } from "@/server/actions/password-reset";
import { readSealedCookie } from "@/server/session/store";

import { ResetCodeForm } from "./reset-code-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.forgot.codeHeading") };
}

/** Forgot password, step 2 of 3: the 4-digit code. The progress is in a sealed cookie. */
export default async function ResetCodePage() {
  const { t, locale } = await getI18n();
  const progress = await readSealedCookie<ResetProgress>("reset");
  if (!progress) redirect(`/${locale}/forgot-password?reason=expired`);
  if (progress.stage === "password") redirect(`/${locale}/forgot-password/new-password`);
  return (
    <AuthCard
      title={t("auth.forgot.codeHeading")}
      intro={t("auth.forgot.codeIntro", { contact: progress.contact })}
      step={t("auth.forgot.step", { step: 2 })}
    >
      <ResetCodeForm sentAt={progress.sentAt} />
    </AuthCard>
  );
}
