import { PanelPasswordPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("sitePassword");

export default function SitePasswordPage() {
  return <PanelPasswordPage panel="site" />;
}
