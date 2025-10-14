"use client";

import CommonSetting from "@/components/common/settings/CommonSetting/CommonSetting";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function CommonSettingPage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("common_setting.common_setting")}>
      <CommonSetting t={t} />
    </ContentLayout>
  );
}
