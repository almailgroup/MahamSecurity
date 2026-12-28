import { panelMetadata } from "@/components/panel/panel-metadata";
import { ManualEntriesPage } from "@/components/time/request-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyManualEntries");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ManualEntriesPage id="companyManualEntries" searchParams={searchParams} />;
}
