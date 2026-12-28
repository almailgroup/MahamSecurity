import { NewSendPage } from "@/components/company-comms/send-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySendNotificationNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewSendPage id="companySendNotificationNew" searchParams={searchParams} />;
}
