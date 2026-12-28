import { panelMetadata } from "@/components/panel/panel-metadata";
import { ManualEntryDetailPage } from "@/components/time/request-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyManualEntries");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <ManualEntryDetailPage id="companyManualEntries" params={params} searchParams={searchParams} />;
}
