import { panelMetadata } from "@/components/panel/panel-metadata";
import { ApprovalDetailPage } from "@/components/time/request-pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyApprovals");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <ApprovalDetailPage id="companyApprovals" params={params} searchParams={searchParams} />;
}
