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

    useEffect(() => {
        if (adminData?.userType === 1) {
            // Redirect to dashboard or any other safe page
            router.replace("/dashboard");
        }
    }, [adminData, router]);

    if (adminData?.userType === 1) {
        // Optionally return null or loading while redirecting
        return null;
    }

    return (
        <ContentLayout title={t("guard_module.guard_list")}>
            <GuardList />
        </ContentLayout>
    );

}
