import { panelMetadata } from "@/components/panel/panel-metadata";
import { ChangePeriodPage } from "@/components/time/scheduling-pages";

export const generateMetadata = panelMetadata("companyChangePeriod");

export default function Page() {
  return <ChangePeriodPage />;
}
