'use client';
import { Metadata } from "next";
import GuardList from "@/components/common/guard/GuardList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { authStore } from "@/context/AuthProvider";
import { useRouter } from "next/navigation";

import { useEffect } from "react";
import { t } from "i18next";

export default function GuardPage() {
    const { adminData } = authStore();
    const router = useRouter();

    if (adminData?.userType !== 3 && adminData?.userType !== 4) {
        router.replace("/dashboard");
    }

    return (
        <ContentLayout title={t("guard_module.guard_list")}>
            <GuardList />
        </ContentLayout>
    );

}
