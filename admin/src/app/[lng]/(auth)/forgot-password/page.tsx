import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import { ComingSoon } from "@/components/ui/coming-soon";
import { PageHeader } from "@/components/ui/page-header";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.forgotPassword.title") };
}

export default async function ForgotPasswordPage() {
  const { t, locale } = await getI18n();
  return (
    <div className="flex w-full max-w-[36rem] flex-col gap-6">
      <PageHeader
        title={t("pages.forgotPassword.title")}
        description={t("pages.forgotPassword.description")}
        className="mb-0 md:mb-0"
      />
      <ComingSoon title={t("common.comingSoon")} detail={t("common.comingSoonDetail")} />
      <ButtonLink
        href={localizePath(locale, "/login")}
        variant="secondary"
        icon={<ArrowLeft />}
        flipIconInRtl
        className="self-start"
      >
        {t("common.backToSignIn")}
      </ButtonLink>
    </div>
  );
}
