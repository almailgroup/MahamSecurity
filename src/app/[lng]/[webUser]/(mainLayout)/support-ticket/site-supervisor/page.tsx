"use client";

import SiteSupportTicket from "@/components/common/support-ticket/Company/SiteSupportTicketList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

export default function SiteSupervisorSupportPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("general_module.support_ticket")}>
            <SiteSupportTicket t={t} lng={lng} ticketUserType={UserType.SITE_SUPERVISOR} />
        </ContentLayout>
    );
}
