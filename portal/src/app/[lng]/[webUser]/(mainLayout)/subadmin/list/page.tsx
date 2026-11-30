"use client";

import SubadminList from "@/components/common/subadmin/SubAdminList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SubadminListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("role.admin_list")}>
      <SubadminList t={t} lng={lng} />
    </ContentLayout>
  );
}
