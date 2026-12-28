import { panelMetadata } from "@/components/panel/panel-metadata";
import { LeavePolicyDetailPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyLeavePolicies");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <LeavePolicyDetailPage params={params} searchParams={searchParams} />;
}
