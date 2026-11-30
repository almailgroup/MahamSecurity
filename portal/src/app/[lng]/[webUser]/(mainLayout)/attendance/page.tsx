"use client";
import AttendanceList from "@/components/common/attendance/AttendanceList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function Attendance({ }: Props) {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, ["validations", "translation"]);

  return (
    <ContentLayout title={t("attendance.user_attendance")}>
      <AttendanceList t={t} lng={lng} />
    </ContentLayout>
  );
}
