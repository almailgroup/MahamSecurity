import { panelMetadata } from "@/components/panel/panel-metadata";
import { CompanySettingsPage } from "@/components/setup/pages";

export const generateMetadata = panelMetadata("companySettings");

export default function Page() {
  return <CompanySettingsPage />;
}
