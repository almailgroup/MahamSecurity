"use client";

import EditPayRoll from "@/components/common/payroll/EditPayroll";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function PayrollEditpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("payroll.edit_payroll")}>
      <EditPayRoll t={t} />
    </ContentLayout>
  );
}
