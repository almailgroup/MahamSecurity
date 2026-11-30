"use client";

import RunPayroll from "@/components/common/payroll/RunPayroll";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function RunPayrollPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={"Pay Slips"}>
            <RunPayroll t={t} />
        </ContentLayout>
    );
}
