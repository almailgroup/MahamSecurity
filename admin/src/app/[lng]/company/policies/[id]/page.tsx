import { PolicyPage } from "@/components/company-policies/policy-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPolicies");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <PolicyPage panel="company" params={params} searchParams={searchParams} />;
}
