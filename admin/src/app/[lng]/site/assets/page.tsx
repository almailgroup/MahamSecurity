import { AssetsPage } from "@/components/ops/asset-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("siteAssets");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <AssetsPage id="siteAssets" searchParams={searchParams} />;
}
