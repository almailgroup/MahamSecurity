"use client";

import RoleAdd from "@/components/common/role/RoleAdd";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function RoleAddpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("role.add_role")}>
      <RoleAdd t={t} lng={lng} />
    </ContentLayout>
  );
}
