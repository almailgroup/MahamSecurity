"use client";

import AvailabilitySetting from "@/components/common/settings/AvailabilitySetting/AvailabilitySetting";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function HolidaySettingpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("general_module.availability_setting")}>
      <AvailabilitySetting t={t} />
    </ContentLayout>
  );
}
