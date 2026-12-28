import { SentItemPage } from "@/components/company-comms/send-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySendNotification");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <SentItemPage id="companySendNotification" params={params} searchParams={searchParams} />;
}
