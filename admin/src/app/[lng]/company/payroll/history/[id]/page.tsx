import { panelMetadata } from "@/components/panel/panel-metadata";
import { SalaryHistoryPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companySalaryHistory");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <SalaryHistoryPage params={params} searchParams={searchParams} />;
}
