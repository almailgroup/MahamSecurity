"use client";

import ComplainList from "@/components/common/complain/ComplainList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { ComplainType } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";

export default function SiteManagementComplainPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout
            title={
                t("complain.site_management_complain_list") ||
                t("complain.site_complain_list")
            }
        >
            <ComplainList
                t={t}
                lng={lng}
                complainType={ComplainType.SITE_MANAGEMENT}
                creatorUserType={UserType.SITE_MANAGEMENT}
            />
        </ContentLayout>
    );
}
