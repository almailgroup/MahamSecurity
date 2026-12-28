import { VisitorDetailPage } from "@/components/ops/visitor-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyVisitors");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <VisitorDetailPage id="companyVisitors" params={params} searchParams={searchParams} />;
}
