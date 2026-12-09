import type { Metadata } from "next";

import { BrandMark } from "@/components/shell/brand-mark";
import { getI18n } from "@/i18n/server";

import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.login.title") };
}

export default async function LoginPage() {
  const { t } = await getI18n();
  return (
    <div className="w-full max-w-[32rem] rounded-card border border-outline bg-surface p-6 shadow-sm sm:p-10">
      <BrandMark title={t("app.brand")} subtitle={t("app.panel")} size="lg" className="mb-8" />
      <h1 className="text-title font-bold text-fg">{t("app.name")}</h1>
      <p className="mt-2 mb-8 text-body text-fg-muted">{t("auth.intro")}</p>
      <LoginForm />
    </div>
  );
}
