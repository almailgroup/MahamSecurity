import { PanelContactPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("siteMobile");

export default function SiteMobilePage() {
  return <PanelContactPage panel="site" type="mobile" />;
}
