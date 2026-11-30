"use client";

import PolicyCreateList from "@/components/common/policy/PolicyCreateList";
import PolicyAssignList from "@/components/common/policy/PolicyAssignList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import permissionProvider from "@/context/PermissionProvider";

export default function PolicyPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    // SITES always sees the assign list (card view)
    // Admin always sees management table
    // SubAdmin sees it only if they have admin_policy_create_list permission
    // Company always sees management table
    // Supervisor sees it only if they have policy_create_list permission
    const showTableList =
        [UserType.ADMIN].includes(adminData?.userType) ||
        ([UserType.SUB_ADMIN].includes(adminData?.userType) &&
            (permissions.includes("admin_policy_create_list") ||
             permissions.includes("admin_policy_list") ||
             permissions.includes("admin_policy_List"))) ||
        [UserType.COMPANY].includes(adminData?.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData?.userType) &&
            (permissions.includes("policy_create_list") ||
             permissions.includes("policy_list") ||
             permissions.includes("policy_List")));

    return (
        <ContentLayout title={t("policy.policy_list")}>
            {showTableList ? (
                <PolicyCreateList t={t} lng={lng} />
            ) : (
                <PolicyAssignList t={t} lng={lng} />
            )}
        </ContentLayout>
    );
}
