import AttendanceList from "@/components/common/attendance/AttendanceList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { t } from "i18next";

export default function Attendance() {
  return (
    <>
      <ContentLayout title={t("guard_module.guard_list")}>
        <AttendanceList />
      </ContentLayout>
    </>
  );
}

