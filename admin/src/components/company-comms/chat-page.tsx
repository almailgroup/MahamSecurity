import "server-only";

import { ChatApp } from "@/app/[lng]/(app)/chat/chat-app";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { FixedTimeZone } from "@/components/team/local-date-time";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { commsPage } from "@/server/company-comms/page";

/**
 * The inbox of the Company and Site panels: the Admin inbox (one socket, no HTTP routes); the
 * server decides who is a contact (the company's office, sites, site supervisors, employees and
 * Admin; site management its company and its own site's people).
 */
export async function PanelChatPage({ id }: { id: "companyChat" | "siteChat" }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("companyComms.pages.chat")} description={page.panel === "site" ? t("companyComms.chat.siteIntro") : t("companyComms.chat.intro")} />
      <FixedTimeZone zone={page.zone}>
        <ChatApp viewer={page.me} imageBase={page.imageBase} />
      </FixedTimeZone>
    </>
  );
}
