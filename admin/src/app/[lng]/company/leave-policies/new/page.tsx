import { panelMetadata } from "@/components/panel/panel-metadata";
import { LeavePolicyNewPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyLeavePolicyNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <LeavePolicyNewPage searchParams={searchParams} />;
}
