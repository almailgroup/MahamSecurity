import { ComplaintDetailPage } from "@/components/ops/complaint-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyComplaints");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <ComplaintDetailPage id="companyComplaints" params={params} searchParams={searchParams} />;
}
