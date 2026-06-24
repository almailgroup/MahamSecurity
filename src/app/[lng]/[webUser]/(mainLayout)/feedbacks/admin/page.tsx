"use client";

import FeedbacksList from "@/components/common/feedback/FeedbacksList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

export default function AdminFeedbacksPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng);

    return (
        <ContentLayout title={t("feedback.admin_feedback")}>
            <FeedbacksList t={t} lng={lng} feedbackApiUserType={UserType.ADMIN} />
        </ContentLayout>
    );
}
