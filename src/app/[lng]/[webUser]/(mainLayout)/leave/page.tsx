"use client";
import LeaveList from "@/components/common/leave/LeaveList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function LeaveListpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  return (
    <ContentLayout title={t("leave.leave_list")}>
      <LeaveList t={t} lng={lng} />
    </ContentLayout>
  );
}
