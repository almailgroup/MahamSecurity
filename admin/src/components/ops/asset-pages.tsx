import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { PageHeader } from "@/components/ui/page-header";
import { opsPages } from "@/config/company-ops";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { isObjectId, type SearchParams } from "@/lib/companies/list";
import { categoryQuery } from "@/lib/ops/asset-query";
import { assetQuery, readAssetFilters, readCategoryFilters, toAsset, toCategory } from "@/lib/ops/assets";
import type { Option } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { opsPage } from "@/server/ops/page";
import { loadSiteOptions } from "@/server/time/load";

import { AssetCategoriesView, AssetDetails, AssetForm, AssetsView } from "./assets";
import { detailFrame, listOf, LoadFailed } from "./page-parts";

type ListId = "companyAssets" | "siteAssets";

/** Categories for pickers and filters (GET /assets/categories). */
async function categoryOptions(activeOnly: boolean): Promise<Option[] | null> {
  const result = await pageApi<unknown>("/assets/categories", { query: { page: 1, limit: 200, isActive: activeOnly ? 1 : undefined } });
  if (!result.ok) return null;
  return (Array.isArray(result.data) ? result.data : []).map(toCategory).map((category) => ({ value: category.id, label: category.title }));
}

/** GET /assets (Company: every asset with its buttons; Site: what is at this site, read only). */
export async function AssetsPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readAssetFilters(await searchParams);
  const company = page.panel === "company";
  const [result, categories, sites] = await Promise.all([
    pageApi<unknown>("/assets", { query: assetQuery(filters, page.panel) }),
    categoryOptions(false),
    company && page.has("site_list") ? loadSiteOptions({ permission: false }) : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("ops.pages.assets")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toAsset(row, page.imageBase));
  return (
    <AssetsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      base={page.base}
      categories={categories}
      sites={sites}
      site={company ? undefined : page.session.user.name}
      can={{ view: page.can("assetView"), add: company && page.can("assetAdd"), categories: company && page.can("assetCategories") }}
      categoriesHref={localizePath(page.lang, opsPages.companyAssetCategories.path)}
    />
  );
}

/** GET /assets/:id with its history; the company's buttons. */
export async function AssetDetailPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const { id: assetId } = await params;
  const frame = detailFrame(page, await searchParams, t("ops.assets.detailTitle"), t("ops.assets.back"));
  if (!isObjectId(assetId)) return frame.notFound(t("ops.assets.notFound"));
  if (!page.can("assetView")) return <PanelNoAccess panel={page.panel} missing={["asset_view"]} />;
  const company = page.panel === "company";
  const assign = company && page.can("assetAssign");
  const [result, sites] = await Promise.all([pageApi<unknown>(`/assets/${assetId}`), assign ? loadSiteOptions({ permission: true }) : Promise.resolve(null)]);
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("ops.assets.notFound"));
    return <LoadFailed title={t("ops.assets.detailTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const asset = toAsset(result.data, page.imageBase);
  if (!asset.id) return frame.notFound(t("ops.assets.notFound"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={asset.name} description={asset.serial} action={frame.link} />
      <AssetDetails
        asset={asset}
        zone={page.zone}
        sites={sites}
        back={frame.back}
        editHref={`${page.base}/${asset.id}/edit?from=${encodeURIComponent(`${page.base}/${asset.id}?from=${encodeURIComponent(frame.back)}`)}`}
        can={{ edit: company && page.can("assetEdit"), remove: company && page.can("assetDelete"), assign }}
      />
    </div>
  );
}

/** Add an asset, or change one (company). */
export async function AssetFormPage({ params, searchParams }: { params?: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const assetId = params ? (await params).id : "";
  const page = await opsPage(assetId ? "companyAssets" : "companyAssetNew");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const list = localizePath(page.lang, opsPages.companyAssets.path);
  const frame = detailFrame({ ...page, base: list }, await searchParams, t(assetId ? "ops.assets.editTitle" : "ops.pages.assetNew", { name: "" }), t("ops.assets.back"));
  if (assetId && !page.can("assetEdit")) return <PanelNoAccess panel={page.panel} missing={["asset_update"]} />;
  if (assetId && !isObjectId(assetId)) return frame.notFound(t("ops.assets.notFound"));
  const [found, categories] = await Promise.all([assetId ? pageApi<unknown>(`/assets/${assetId}`) : Promise.resolve(null), categoryOptions(true)]);
  if (found && !found.ok) {
    if (found.error.kind === "message") return frame.notFound(t("ops.assets.notFound"));
    return <LoadFailed title={t("ops.assets.detailTitle")} message={errorText(found.error, t)} action={frame.link} />;
  }
  const asset = found?.ok ? toAsset(found.data, page.imageBase) : null;
  if (assetId && !asset?.id) return frame.notFound(t("ops.assets.notFound"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={asset ? t("ops.assets.editTitle", { name: asset.name }) : t("ops.pages.assetNew")} description={t("ops.assets.formIntro")} action={frame.link} />
      <AssetForm asset={asset} categories={categories} back={frame.back} detailBase={list} />
    </div>
  );
}

/** GET /assets/categories (company). */
export async function AssetCategoriesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await opsPage("companyAssetCategories");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readCategoryFilters(await searchParams);
  const result = await pageApi<unknown>("/assets/categories", { query: categoryQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("ops.pages.assetCategories")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toCategory);
  return (
    <AssetCategoriesView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      back={localizePath(page.lang, opsPages.companyAssets.path)}
      can={{ add: page.can("assetCategoryAdd"), edit: page.can("assetCategoryEdit") }}
    />
  );
}
