import { panelMetadata } from "@/components/panel/panel-metadata";
import { PayrollPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPayroll");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PayrollPage searchParams={searchParams} />;
}
