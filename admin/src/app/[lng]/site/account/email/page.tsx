import { PanelContactPage } from "@/components/panel/panel-account-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("siteEmail");

export default function SiteEmailPage() {
  return <PanelContactPage panel="site" type="email" />;
}
