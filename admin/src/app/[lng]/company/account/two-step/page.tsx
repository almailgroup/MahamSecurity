import { PanelTwoStepPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("companyTwoStep");

export default function CompanyTwoStepPage() {
  return <PanelTwoStepPage panel="company" />;
}
