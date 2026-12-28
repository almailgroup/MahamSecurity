import { PanelAccount } from "@/components/panel/panel-account";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("companyAccount");

export default function CompanyAccountPage() {
  return <PanelAccount panel="company" />;
}
