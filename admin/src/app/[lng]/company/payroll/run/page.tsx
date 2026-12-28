import { panelMetadata } from "@/components/panel/panel-metadata";
import { PayrollRunPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPayrollRun");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PayrollRunPage searchParams={searchParams} />;
}
