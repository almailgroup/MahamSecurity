"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import ComplainList from "@/components/common/complain/ComplainList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { ComplainType } from "@/actions/complainTypes";

/** Site portal: own site complains. Company legacy URL → site-management. */
export default function SiteComplainPage() {
    const params = useParams() as { lng: string; webUser: string };
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");
    const userType = Number(adminData?.userType);

    useEffect(() => {
        if (
            userType === UserType.COMPANY ||
            userType === UserType.COMPANY_ROLE
        ) {
            router.replace(
                `/${params.lng}/${params.webUser}/complain/site-management`
            );
        }
    }, [userType, params.lng, params.webUser, router]);

    // Company viewers redirect above; still avoid flashing their list.
    if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
        return null;
    }

    const isSiteSupervisor = userType === UserType.SITE_SUPERVISOR;
    const complainType = isSiteSupervisor
        ? ComplainType.SITE_SUPERVISOR
        : ComplainType.SITE_MANAGEMENT;
    const title = isSiteSupervisor
        ? t("complain.site_supervisor_complain_list") || t("complain.site_complain_list")
        : t("complain.site_complain_list");

    return (
        <ContentLayout title={title}>
            <ComplainList
                t={t}
                lng={lng}
                complainType={complainType}
                listScope="own"
            />
        </ContentLayout>
    );
}
