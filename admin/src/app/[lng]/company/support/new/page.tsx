import { NewTicketPage } from "@/components/company-comms/support-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySupportNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewTicketPage id="companySupportNew" searchParams={searchParams} />;
}
