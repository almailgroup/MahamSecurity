import { PanelAccount } from "@/components/panel/panel-account";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("siteAccount");

export default function SiteAccountPage() {
  return <PanelAccount panel="site" />;
}
