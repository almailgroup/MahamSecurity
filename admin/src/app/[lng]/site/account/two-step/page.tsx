import { PanelTwoStepPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("siteTwoStep");

export default function SiteTwoStepPage() {
  return <PanelTwoStepPage panel="site" />;
}
