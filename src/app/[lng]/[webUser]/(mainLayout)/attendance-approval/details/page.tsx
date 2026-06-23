"use client";
import AttendanceApprovalDetails from "@/components/common/attendance-approval/AttendanceApprovalDetails";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function AttendanceApprovalDetailsPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("attendance.approval_details")}>
            <AttendanceApprovalDetails t={t} />
        </ContentLayout>
    );
}
