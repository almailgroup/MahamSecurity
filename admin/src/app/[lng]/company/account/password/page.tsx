import { PanelPasswordPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("companyPassword");

export default function CompanyPasswordPage() {
  return <PanelPasswordPage panel="company" />;
}
