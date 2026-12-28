import { panelMetadata } from "@/components/panel/panel-metadata";
import { LeavePage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteLeave");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <LeavePage id="siteLeave" searchParams={searchParams} />;
}
