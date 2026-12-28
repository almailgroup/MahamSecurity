import { panelMetadata } from "@/components/panel/panel-metadata";
import { LeavePoliciesPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyLeavePolicies");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <LeavePoliciesPage searchParams={searchParams} />;
}
