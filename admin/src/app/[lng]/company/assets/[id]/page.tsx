import { AssetDetailPage } from "@/components/ops/asset-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyAssets");

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return <AssetDetailPage id="companyAssets" params={params} searchParams={searchParams} />;
}
