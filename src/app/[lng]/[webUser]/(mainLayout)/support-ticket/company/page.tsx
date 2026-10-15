"use client";

import CompanySupportTicket from "@/components/common/support-ticket/Site/CompanySupportTicketList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

type Props = {};

export default function CompanySupportpage({}: Props) {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    return (
        <ContentLayout title={t("ticket.site_management_ticket_list")}>
            <CompanySupportTicket
                t={t}
                lng={lng}
                listScope="own"
                creatorUserType={UserType.SITE_MANAGEMENT}
            />
        </ContentLayout>
    );
}
