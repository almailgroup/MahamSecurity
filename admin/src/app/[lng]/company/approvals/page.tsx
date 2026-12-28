import { panelMetadata } from "@/components/panel/panel-metadata";
import { ApprovalsPage } from "@/components/time/request-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyApprovals");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ApprovalsPage id="companyApprovals" searchParams={searchParams} />;
}
