import { CmsPagesPage } from "@/components/company-comms/cms-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";

export const generateMetadata = panelMetadata("companyCms");

export default function Page() {
  return <CmsPagesPage id="companyCms" />;
}
