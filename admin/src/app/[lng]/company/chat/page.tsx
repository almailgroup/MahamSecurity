import { PanelChatPage } from "@/components/company-comms/chat-page";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("companyChat");

export default function Page() {
  return <PanelChatPage id="companyChat" />;
}
