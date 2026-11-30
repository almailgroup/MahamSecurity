"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { ContentLayout } from "@/components/layout/contentLayout";
import EmployeeActivationRequestList from "@/components/common/employee-activation-request/EmployeeActivationRequestList";
import { getAccountDeleteRequesterRoleLabel } from "@/helpers/accountDeleteRequestStatusHelper";

export default function EmployeeActivationRequestsPage() {
  const params = useParams() as { lng: string };
  const searchParams = useSearchParams();
  const { lng } = params;
  const { t } = useTranslation(lng);

  const requesterUserType = Number(searchParams?.get("requesterUserType") || 0);
  const roleLabel = requesterUserType
    ? getAccountDeleteRequesterRoleLabel(requesterUserType, t)
    : "";
  const baseTitle = t("employee_activation_request.employee_activation_requests");
  const title =
    roleLabel && roleLabel !== "-" ? `${roleLabel} — ${baseTitle}` : baseTitle;

  return (
    <ContentLayout title={title}>
      <EmployeeActivationRequestList t={t} lng={lng} />
    </ContentLayout>
  );
}
