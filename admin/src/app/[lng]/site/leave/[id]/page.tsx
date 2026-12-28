import { panelMetadata } from "@/components/panel/panel-metadata";
import { LeaveDetailPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteLeave");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <LeaveDetailPage id="siteLeave" params={params} searchParams={searchParams} />;
}
