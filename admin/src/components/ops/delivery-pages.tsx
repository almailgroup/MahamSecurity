import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { opsPages } from "@/config/company-ops";
import { PageHeader } from "@/components/ui/page-header";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { isObjectId, type SearchParams } from "@/lib/companies/list";
import { deliveryQuery, kindQuery, readDeliveryFilters, readKindFilters, toDelivery, toKind } from "@/lib/ops/deliveries";
import { localText } from "@/lib/ops/common";
import type { Option } from "@/lib/time/model";
import { arr, idOf, obj } from "@/lib/time/read";
import { pageApi } from "@/server/api/client";
import { opsPage } from "@/server/ops/page";
import { loadSiteOptions } from "@/server/time/load";

import { DeliveriesView, DeliveryDetails, DeliveryForm, DeliveryKindsView } from "./deliveries";
import { detailFrame, listOf, LoadFailed } from "./page-parts";

type ListId = "companyDeliveries" | "siteDeliveries";

/** Active delivery kinds for pickers (GET /delivery/types?isActive=1). */
async function kindOptions(lang: string): Promise<Option[] | null> {
  const result = await pageApi<unknown>("/delivery/types", { query: { page: 1, limit: 200, isActive: 1 } });
  if (!result.ok) return null;
  return arr(result.data)
    .map((entry) => ({ value: idOf(entry), label: localText(obj(entry).title, lang) }))
    .filter((option) => option.value && option.label);
}

/** GET /delivery/list (Company: every site, read only; Site: its own, with its next steps). */
export async function DeliveriesPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readDeliveryFilters(await searchParams);
  const company = page.panel === "company";
  const [result, kinds, sites] = await Promise.all([
    pageApi<unknown>("/delivery/list", { query: deliveryQuery(filters, page.panel) }),
    kindOptions(page.lang),
    company && page.has("site_list") ? loadSiteOptions({ permission: false }) : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("ops.pages.deliveries")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toDelivery(row, page.imageBase, page.lang));
  return (
    <DeliveriesView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      base={page.base}
      zone={page.zone}
      kinds={kinds}
      sites={sites}
      site={company ? undefined : page.session.user.name}
      can={{ view: page.can("deliveryView"), handle: page.can("deliveryHandle"), kinds: page.can("deliveryTypes") }}
      kindsHref={company ? localizePath(page.lang, opsPages.companyDeliveryTypes.path) : ""}
    />
  );
}

/** GET /delivery/details: the parcel, its files and history, and site management's next step. */
export async function DeliveryDetailPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const { id: deliveryId } = await params;
  const query = await searchParams;
  const frame = detailFrame(page, query, t("ops.deliveries.detailTitle"), t("ops.deliveries.back"));
  if (!isObjectId(deliveryId)) return frame.notFound(t("ops.deliveries.notFound"));
  if (!page.can("deliveryView")) return <PanelNoAccess panel={page.panel} missing={["delivery_view"]} />;
  const result = await pageApi<unknown>("/delivery/details", { query: { deliveryId } });
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("ops.deliveries.notFound"));
    return <LoadFailed title={t("ops.deliveries.detailTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const row = toDelivery(result.data, page.imageBase, page.lang);
  if (!row.id) return frame.notFound(t("ops.deliveries.notFound"));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={row.kind || t("ops.deliveries.detailTitle")} description={row.site?.name} action={frame.link} />
      <DeliveryDetails row={row} zone={page.zone} canHandle={page.can("deliveryHandle")} />
    </div>
  );
}

/** Site management asks guards to watch for a parcel. */
export async function DeliveryFormPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await opsPage("siteDeliveryNew");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const list = localizePath(page.lang, opsPages.siteDeliveries.path);
  const frame = detailFrame({ ...page, base: list }, await searchParams, t("ops.pages.deliveryNew"), t("ops.deliveries.back"));
  if (!page.can("deliveryHandle")) return <PanelNoAccess panel={page.panel} missing={[]} />;
  const kinds = await kindOptions(page.lang);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.deliveryNew")} description={t("ops.deliveries.formIntro")} action={frame.link} />
      <DeliveryForm kinds={kinds} now={{ day: page.today, time: page.nowTime }} back={frame.back} />
    </div>
  );
}

/** GET /delivery/types: the company's delivery kinds, in four languages. */
export async function DeliveryKindsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await opsPage("companyDeliveryTypes");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readKindFilters(await searchParams);
  const result = await pageApi<unknown>("/delivery/types", { query: kindQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("ops.pages.deliveryTypes")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toKind);
  return (
    <DeliveryKindsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      back={localizePath(page.lang, opsPages.companyDeliveries.path)}
      can={{ add: page.can("deliveryTypeAdd"), edit: page.can("deliveryTypeEdit") }}
    />
  );
}
