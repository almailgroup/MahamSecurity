"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { ContentLayout } from "@/components/layout/contentLayout";
import EmployeeActivationRequestList from "@/components/common/employee-activation-request/EmployeeActivationRequestList";

export default function EmployeeActivationRequestsPage() {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng);

  return (
    <ContentLayout title={t("employee_activation_request.employee_activation_requests")}>
      <EmployeeActivationRequestList t={t} lng={lng} />
    </ContentLayout>
  );
}
