import { panelMetadata } from "@/components/panel/panel-metadata";
import { PenaltyDetailPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPenalties");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <PenaltyDetailPage id="companyPenalties" params={params} searchParams={searchParams} />;
}
