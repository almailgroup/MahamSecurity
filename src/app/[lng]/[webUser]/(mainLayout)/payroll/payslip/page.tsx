'use client';
import PayslipPage from "@/components/common/payroll/PaySlipPage";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

export default function PaySlip() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations")

    return (
        <ContentLayout title={'Pay Slips'}>
            <PayslipPage t={t} lng={lng} />
        </ContentLayout>
    );

}
