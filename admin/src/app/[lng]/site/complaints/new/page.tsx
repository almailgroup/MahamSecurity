import { ComplaintFormPage } from "@/components/ops/complaint-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteComplaintNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <ComplaintFormPage searchParams={searchParams} />;
}
