"use client";

import AnnouncementCreateList from "@/components/common/announcement/AnnouncementCreateList";
import AnnouncementAssignList from "@/components/common/announcement/AnnouncementAssignList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import permissionProvider from "@/context/PermissionProvider";

export default function AnnouncementPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    // SITES always sees the assign list (card view)
    // Admin always sees management table
    // SubAdmin sees it only if they have admin_announcement_create_list permission
    // Company always sees management table
    // Supervisor sees it only if they have announcement_create_list permission
    const showTableList =
        [UserType.ADMIN].includes(adminData?.userType) ||
        ([UserType.SUB_ADMIN].includes(adminData?.userType) && permissions.includes("admin_announcement_create_list")) ||
        [UserType.COMPANY].includes(adminData?.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData?.userType) && permissions.includes("announcement_create_list"));

    return (
        <ContentLayout title={t("announcement.announcement_list")}>
            {showTableList ? (
                <AnnouncementCreateList t={t} lng={lng} />
            ) : (
                <AnnouncementAssignList t={t} lng={lng} />
            )}
        </ContentLayout>
    );
}
