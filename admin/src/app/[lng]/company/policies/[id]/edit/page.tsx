import { EditPolicyPage } from "@/components/company-policies/policy-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPolicies");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <EditPolicyPage params={params} searchParams={searchParams} />;
}
