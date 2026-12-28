import { VisitorsPage } from "@/components/ops/visitor-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteVisitors");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <VisitorsPage id="siteVisitors" searchParams={searchParams} />;
}
