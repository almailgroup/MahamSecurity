import { panelMetadata } from "@/components/panel/panel-metadata";
import { CommonSettingsPage } from "@/components/setup/pages";

export const generateMetadata = panelMetadata("companySettingsCommon");

export default function Page() {
  return <CommonSettingsPage />;
}
