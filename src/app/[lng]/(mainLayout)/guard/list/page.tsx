'use client';
import { Metadata } from "next";
import GuardList from "@/components/common/guard/GuardList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

export default function GuardPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations")
    // const { adminData } = authStore();
    // const router = useRouter();

    // if (adminData?.userType !== 3 && adminData?.userType !== 4) {
    //     router.replace("/dashboard");
    // }

    return (
        <ContentLayout title={t("guard_module.guard_list")}>
            <GuardList t={t} />
        </ContentLayout>
    );

}
