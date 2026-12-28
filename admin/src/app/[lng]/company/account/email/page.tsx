import { PanelContactPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("companyEmail");

export default function CompanyEmailPage() {
  return <PanelContactPage panel="company" type="email" />;
}
