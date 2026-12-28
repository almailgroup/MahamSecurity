import { ComplaintsPage } from "@/components/ops/complaint-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyComplaints");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ComplaintsPage id="companyComplaints" searchParams={searchParams} />;
}
