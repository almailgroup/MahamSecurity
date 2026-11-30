"use client";
import LeaveDetails from "@/components/common/leave/LeaveDetails";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function SiteAddpage({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");
  return (
    <ContentLayout title={t("leave.leave_details")}>
      <LeaveDetails t={t} />
    </ContentLayout>
  );
}
