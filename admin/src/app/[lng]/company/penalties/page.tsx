import { panelMetadata } from "@/components/panel/panel-metadata";
import { PenaltiesPage } from "@/components/pay/pages";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyPenalties");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PenaltiesPage id="companyPenalties" searchParams={searchParams} />;
}
