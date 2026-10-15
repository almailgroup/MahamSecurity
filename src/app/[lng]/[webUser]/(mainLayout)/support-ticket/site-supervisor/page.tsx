"use client";

import SiteSupportTicket from "@/components/common/support-ticket/Company/SiteSupportTicketList";
import CompanySupportTicket from "@/components/common/support-ticket/Site/CompanySupportTicketList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

export default function SiteSupervisorSupportPage() {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isSiteManagement = Number(adminData?.userType) === UserType.SITE_MANAGEMENT;

    return (
        <ContentLayout
            title={
                isSiteManagement
                    ? t("ticket.site_supervisor_ticket_list")
                    : t("general_module.support_ticket")
            }
        >
            {isSiteManagement ? (
                <CompanySupportTicket
                    t={t}
                    lng={lng}
                    listScope="assigned"
                    creatorUserType={UserType.SITE_SUPERVISOR}
                />
            ) : (
                <SiteSupportTicket t={t} lng={lng} ticketUserType={UserType.SITE_SUPERVISOR} />
            )}
        </ContentLayout>
    );
}
