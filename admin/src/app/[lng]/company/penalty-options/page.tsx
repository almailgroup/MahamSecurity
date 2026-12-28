import { panelMetadata } from "@/components/panel/panel-metadata";
import { PenaltyOptionsPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPenaltyOptions");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PenaltyOptionsPage searchParams={searchParams} />;
}
