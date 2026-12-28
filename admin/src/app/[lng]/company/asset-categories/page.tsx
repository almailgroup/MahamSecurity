import { AssetCategoriesPage } from "@/components/ops/asset-pages";
import { panelMetadata } from "@/components/panel/panel-metadata";
import type { SearchParams } from "@/lib/companies/list";

export const generateMetadata = panelMetadata("companyAssetCategories");

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <AssetCategoriesPage searchParams={searchParams} />;
}
