import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { PageHeader } from "@/components/ui/page-header";
import { pageAccess } from "@/config/access";
import { getI18n } from "@/i18n/server";
import { requireAccess } from "@/server/auth";
import { getServerSettings } from "@/server/settings";

import { ChatApp } from "./chat-app";

export const generateMetadata = pageMetadata("chat");

/**
 * The inbox. Everything here goes over the one socket (the backend has no HTTP chat routes), so
 * the page only hands the client who is reading and where files live; `?c=` opens a conversation.
 */
export default async function ChatPage() {
  const access = await requireAccess(pageAccess.chat);
  if (!access.allowed) return <NoAccess />;
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("pages.chat.title")} description={t("pages.chat.description")} />
      <ChatApp
        viewer={{ id: access.session.user.id, userType: access.viewer.userType }}
        imageBase={getServerSettings().imageBaseUrl}
      />
    </>
  );
}
