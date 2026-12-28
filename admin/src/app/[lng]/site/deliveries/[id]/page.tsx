import { DeliveryDetailPage } from "@/components/ops/delivery-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteDeliveries");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <DeliveryDetailPage id="siteDeliveries" params={params} searchParams={searchParams} />;
}
