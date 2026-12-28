import { panelMetadata } from "@/components/panel/panel-metadata";
import { DeleteRequestsPage } from "@/components/setup/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyDeleteRequests");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <DeleteRequestsPage searchParams={searchParams} />;
}
