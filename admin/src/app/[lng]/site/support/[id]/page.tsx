import { TicketPage } from "@/components/company-comms/support-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteSupport");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <TicketPage id="siteSupport" params={params} searchParams={searchParams} />;
}
