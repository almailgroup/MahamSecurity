"use client";
import AttendanceApprovalList from "@/components/common/attendance-approval/AttendanceApprovalList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function AttendanceApprovalPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("attendance.approval_list")}>
            <AttendanceApprovalList t={t} lng={lng} />
        </ContentLayout>
    );
}
