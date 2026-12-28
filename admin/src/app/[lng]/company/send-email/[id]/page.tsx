import { SentItemPage } from "@/components/company-comms/send-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySendEmail");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <SentItemPage id="companySendEmail" params={params} searchParams={searchParams} />;
}
