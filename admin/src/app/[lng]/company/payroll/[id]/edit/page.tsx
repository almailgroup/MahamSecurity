import { panelMetadata } from "@/components/panel/panel-metadata";
import { WageEditPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPayroll");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <WageEditPage params={params} searchParams={searchParams} />;
}
