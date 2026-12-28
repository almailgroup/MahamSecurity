import { DeliveryDetailPage } from "@/components/ops/delivery-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyDeliveries");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <DeliveryDetailPage id="companyDeliveries" params={params} searchParams={searchParams} />;
}
