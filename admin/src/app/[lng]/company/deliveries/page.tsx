import { DeliveriesPage } from "@/components/ops/delivery-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyDeliveries");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <DeliveriesPage id="companyDeliveries" searchParams={searchParams} />;
}
