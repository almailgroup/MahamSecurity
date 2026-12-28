import { panelMetadata } from "@/components/panel/panel-metadata";
import { PenaltyNewPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("sitePenaltyNew");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PenaltyNewPage id="sitePenaltyNew" searchParams={searchParams} />;
}
