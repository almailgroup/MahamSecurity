"use client";

import AdminFeedbackList from "@/components/common/feedback/AdminFeedbackList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

export default function AdminSiteFeedbacksPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("feedback.site_feedback")}>
            <AdminFeedbackList t={t} lng={lng} feedbackApiUserType={UserType.SITE_MANAGEMENT} />
        </ContentLayout>
    );
}
