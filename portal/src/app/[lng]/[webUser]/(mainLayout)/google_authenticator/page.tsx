"use client";
import GoogleAuthentication from "@/components/common/google-authenticator/GoogleAuthentication";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function GoogleAuthenticatorPage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");
  return (
    <ContentLayout title={t("authenticator.google_2fa_authentication")}>
      <GoogleAuthentication t={t} />
    </ContentLayout>
  );
}
