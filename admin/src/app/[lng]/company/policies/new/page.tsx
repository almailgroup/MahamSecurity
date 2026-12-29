import { NewPolicyPage } from "@/components/company-policies/policy-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPolicyNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewPolicyPage searchParams={searchParams} />;
}
