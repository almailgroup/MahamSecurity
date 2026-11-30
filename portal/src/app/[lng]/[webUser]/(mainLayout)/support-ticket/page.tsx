"use client";

import CompanySupportTicket from "@/components/common/support-ticket/Admin/CompanySupportTicketList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";

type Props = {};

export default function CompanySupportpage({ }: Props) {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("general_module.support_ticket")}>
            <CompanySupportTicket t={t} lng={lng} />
        </ContentLayout>
    );
}
