'use client';
import { Metadata } from "next";
import PayRollList from "@/components/common/payroll/PayRollList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"

export default function GuardPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations")

    return (
        <ContentLayout title={t("payroll.payroll_list")}>
            <PayRollList t={t} lng={lng} />
        </ContentLayout>
    );

}
