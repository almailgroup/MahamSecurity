"use client";

import ComplainList from "@/components/common/complain/ComplainList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { ComplainType } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

export default function GuardComplainPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const viewerType = Number(adminData?.userType);
    const isAssignedList =
        viewerType === UserType.SITE_MANAGEMENT || viewerType === UserType.SITE_SUPERVISOR;

    return (
        <ContentLayout title={t("complain.guard_complain_list")}>
            <ComplainList
                t={t}
                lng={lng}
                complainType={ComplainType.GUARD}
                listScope={isAssignedList ? "assigned" : undefined}
            />
        </ContentLayout>
    );
}
