"use client";

import ComplainList from "@/components/common/complain/ComplainList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { ComplainType } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

export default function SiteSupervisorComplainPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isSiteManagement = Number(adminData?.userType) === UserType.SITE_MANAGEMENT;

    return (
        <ContentLayout
            title={
                t("complain.site_supervisor_complain_list") ||
                t("complain.site_complain_list")
            }
        >
            <ComplainList
                t={t}
                lng={lng}
                complainType={ComplainType.SITE_SUPERVISOR}
                creatorUserType={isSiteManagement ? undefined : UserType.SITE_SUPERVISOR}
                listScope={isSiteManagement ? "assigned" : undefined}
            />
        </ContentLayout>
    );
}
