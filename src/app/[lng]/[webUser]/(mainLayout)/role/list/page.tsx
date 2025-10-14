"use client";

import RoleList from "@/components/common/role/RoleList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function RoleListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("role.role_list")}>
      <RoleList t={t} lng={lng} />
    </ContentLayout>
  );
}
