import { panelMetadata } from "@/components/panel/panel-metadata";
import { PayslipPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPayslip");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <PayslipPage params={params} searchParams={searchParams} />;
}
