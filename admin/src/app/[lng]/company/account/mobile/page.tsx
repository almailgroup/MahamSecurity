import { PanelContactPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("companyMobile");

export default function CompanyMobilePage() {
  return <PanelContactPage panel="company" type="mobile" />;
}
