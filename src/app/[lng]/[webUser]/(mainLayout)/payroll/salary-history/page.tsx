"use client";

import SalaryHistoryPage from "@/components/common/payroll/SalaryHistoryPage";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PayrollSalaryHistoryPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("payroll.salary_history.title")}>
      <SalaryHistoryPage t={t} />
    </ContentLayout>
  );
}
