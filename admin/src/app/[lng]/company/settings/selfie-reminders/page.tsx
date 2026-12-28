import { panelMetadata } from "@/components/panel/panel-metadata";
import { SelfieSettingsPage } from "@/components/setup/pages";

export const generateMetadata = panelMetadata("companySettingsSelfie");

export default function Page() {
  return <SelfieSettingsPage />;
}
