"use client";

import { ArrowLeftRight, Package, Plus, Settings2, Trash2, Undo2, UserRoundPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { DialogButtons, SiteFilter } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, RadioGroup, Select, Switch, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import {
  ASSET_STATUSES,
  assetSchema,
  canGive,
  canGiveOn,
  canRemove,
  canSwitch,
  canTakeBack,
  categorySchema,
  CONDITIONS,
  DESCRIPTION_MAX,
  giveSchema,
  holderOf,
  NAME_MAX,
  NOTES_MAX,
  notesSchema,
  SERIAL_MAX,
  type Asset,
  type AssetCategory,
  type AssetFilters,
  type AssetStatus,
  type CategoryFilters,
  type Condition,
  type GiveTarget,
} from "@/lib/ops/assets";
import { formatDayTime } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import {
  deleteAsset,
  giveAssets,
  loadAssetPeople,
  loadAvailableAssets,
  saveAsset,
  saveAssetCategory,
  switchAsset,
  takeBackAsset,
  toggleAssetCategory,
} from "@/server/actions/ops-assets";

import { FileLinks, FilesField, filesValueOf, OpsStatus, type FilesValue } from "./parts";

const STATUS_TONE = { available: "success", withSite: "info", withEmployee: "progress" } as const;
const CONDITION_TONE = { good: "success", fair: "info", damaged: "pending", lost: "danger" } as const;
const statusKey = (status: AssetStatus) => `ops.assets.status.${status}` as MessageKey;
const conditionKey = (condition: Condition) => `ops.assets.condition.${condition}` as MessageKey;

export function AssetsView({
  rows,
  total,
  totalPages,
  filters,
  base,
  categories,
  sites,
  site,
  can,
  categoriesHref,
}: {
  rows: Asset[];
  total: number;
  totalPages: number;
  filters: AssetFilters;
  base: string;
  categories: Option[] | null;
  sites: Option[] | null;
  site?: string;
  can: { view: boolean; add: boolean; categories: boolean };
  categoriesHref: string;
}) {
  const { t } = useI18n();
  const list = useListUrl({
    search: filters.search,
    status: filters.status,
    condition: filters.condition,
    category: filters.category,
    site: filters.site,
    state: filters.state,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.status || filters.condition || filters.category || filters.site || filters.state);
  const clear = () => list.go({ search: "", status: "", condition: "", category: "", site: "", state: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<Asset>] | [] = can.view
    ? [{ label: t("ops.common.open"), accessibleLabel: (row) => t("ops.assets.openLabel", { name: row.name }), href: (row) => `${base}/${row.id}?from=${back}` }]
    : [];
  const add = can.add ? (
    <AreaLink href={`${base}/new?from=${back}`} icon="add">
      {t("ops.pages.assetNew")}
    </AreaLink>
  ) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.pages.assets")}
        description={site ? t("ops.assets.siteIntro", { site }) : t("ops.assets.intro")}
        action={
          add || can.categories ? (
            <ButtonRow>
              {can.categories ? (
                <AreaLink href={categoriesHref} icon="forward" variant="secondary" size="md">
                  {t("ops.pages.assetCategories")}
                </AreaLink>
              ) : null}
              {add}
            </ButtonRow>
          ) : null
        }
      />
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.assets.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("ops.assets.holder")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as AssetFilters["status"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(ASSET_STATUSES) as AssetStatus[]).map((value) => ({ value, label: t(statusKey(value)) }))]}
        />
        <Select
          label={t("ops.assets.conditionLabel")}
          value={list.shown.condition}
          onChange={(event) => list.go({ condition: event.target.value as AssetFilters["condition"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(CONDITIONS) as Condition[]).map((value) => ({ value, label: t(conditionKey(value)) }))]}
        />
        {categories ? (
          <Select label={t("ops.assets.category")} value={list.shown.category} onChange={(event) => list.go({ category: event.target.value })} options={[{ value: "", label: t("ops.filters.all") }, ...categories]} />
        ) : null}
        {site || !sites ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <Select
          label={t("ops.assets.inUse")}
          value={list.shown.state}
          onChange={(event) => list.go({ state: event.target.value as AssetFilters["state"] })}
          options={[
            { value: "", label: t("ops.filters.all") },
            { value: "active", label: t("ops.assets.on") },
            { value: "off", label: t("ops.assets.off") },
          ]}
        />
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={Package}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : (
              add
            )
          }
        >
          {filtered ? t("ops.assets.filtered") : t("ops.assets.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.assets")}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("ops.assets.name"),
              primary: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi className="break-words">{row.name}</bdi>
                  <span className="text-caption text-fg-muted" dir="ltr">
                    {row.serial}
                  </span>
                </span>
              ),
            },
            { key: "category", header: t("ops.assets.category"), cell: (row) => <bdi>{row.category || t("ops.common.notSet")}</bdi> },
            {
              key: "holder",
              header: t("ops.assets.holder"),
              cell: (row) => (
                <span className="flex flex-col items-start gap-1">
                  <OpsStatus tone={STATUS_TONE[row.status]} label={statusKey(row.status)} />
                  {holderOf(row) ? <bdi className="text-caption text-fg-muted">{holderOf(row)}</bdi> : null}
                </span>
              ),
            },
            { key: "condition", header: t("ops.assets.conditionLabel"), cell: (row) => <OpsStatus tone={CONDITION_TONE[row.condition]} label={conditionKey(row.condition)} /> },
            { key: "active", header: t("ops.assets.inUse"), cell: (row) => (row.active ? t("ops.assets.on") : t("ops.assets.off")) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

const HISTORY = ["CREATED", "UPDATED", "DEACTIVATED", "ACTIVATED", "DELETED", "ASSIGN", "HANDOVER", "RETURN", "CANCEL", "REASSIGN"];
const historyKey = (action: string) => `ops.assets.history.${HISTORY.includes(action) ? action : "OTHER"}` as MessageKey;

type Dialog = "give" | "giveOn" | "takeBack" | "remove" | null;

export function AssetDetails({
  asset,
  zone,
  sites,
  back,
  editHref,
  can,
}: {
  asset: Asset;
  zone: string;
  sites: Option[] | null;
  back: string;
  editHref: string;
  can: { edit: boolean; remove: boolean; assign: boolean };
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  const action = useAreaAction();
  const [dialog, setDialog] = useState<Dialog>(null);
  const holder = holderOf(asset);
  return (
    <div className="flex flex-col gap-8">
      <ButtonRow>
        {can.remove && canRemove(asset) ? (
          <Button variant="danger" icon={Trash2} onClick={() => setDialog("remove")}>
            {t("ops.assets.delete")}
          </Button>
        ) : null}
        {can.edit ? (
          <AreaLink href={editHref} icon="edit" variant="secondary" size="md">
            {t("ops.assets.edit")}
          </AreaLink>
        ) : null}
        {can.assign && canTakeBack(asset) ? (
          <Button variant="secondary" icon={Undo2} onClick={() => setDialog("takeBack")}>
            {t("ops.assets.takeBack")}
          </Button>
        ) : null}
        {can.assign && canGiveOn(asset) ? (
          <Button variant="secondary" icon={ArrowLeftRight} onClick={() => setDialog("giveOn")}>
            {t("ops.assets.giveOn")}
          </Button>
        ) : null}
        {can.assign && canGive(asset) ? (
          <Button size="lg" icon={UserRoundPlus} onClick={() => setDialog("give")}>
            {t("ops.assets.give")}
          </Button>
        ) : null}
      </ButtonRow>
      {can.edit && canSwitch(asset) ? (
        <Switch
          label={asset.active ? t("ops.assets.inUseOn") : t("ops.assets.inUseOff")}
          help={t("ops.assets.inUseHelp")}
          checked={asset.active}
          disabled={action.pending}
          onChange={() => action.run(() => switchAsset({ id: asset.id, on: !asset.active }))}
        />
      ) : null}
      <Section title={t("ops.assets.about")}>
        <DetailList
          empty={t("ops.common.notSet")}
          items={[
            { label: t("ops.assets.holder"), value: <OpsStatus tone={STATUS_TONE[asset.status]} label={statusKey(asset.status)} /> },
            { label: t("ops.assets.heldBy"), value: holder },
            { label: t("ops.assets.serial"), value: asset.serial, ltr: true },
            { label: t("ops.assets.category"), value: asset.category },
            { label: t("ops.assets.conditionLabel"), value: <OpsStatus tone={CONDITION_TONE[asset.condition]} label={conditionKey(asset.condition)} /> },
            { label: t("ops.assets.inUse"), value: asset.active ? t("ops.assets.on") : t("ops.assets.off") },
            { label: t("ops.assets.addedBy"), value: asset.addedBy },
            { label: t("ops.assets.added"), value: formatDayTime(asset.createdAt, intlLocale, zone) },
          ]}
        />
        {asset.description ? <p className="whitespace-pre-line break-words text-body text-fg">{asset.description}</p> : null}
        <FileLinks files={asset.photos} />
      </Section>
      <Section title={t("ops.assets.historyTitle")}>
        {asset.history.length === 0 ? <p className="text-body text-fg-muted">{t("ops.assets.noHistory")}</p> : null}
        <ol className="flex flex-col gap-3">
          {asset.history.map((entry, index) => (
            <li key={entry.id || index} className="flex flex-col gap-1 rounded-control border border-outline p-4">
              <span className="text-body font-medium text-fg">{t(historyKey(entry.action))}</span>
              {entry.from || entry.to ? (
                <span className="text-body text-fg">
                  {entry.from && entry.to
                    ? t("ops.assets.fromTo", { from: entry.from, to: entry.to })
                    : entry.to
                      ? t("ops.assets.toName", { name: entry.to })
                      : t("ops.assets.fromName", { name: entry.from })}
                </span>
              ) : null}
              {entry.notes ? <p className="whitespace-pre-line text-body text-fg-muted">{entry.notes}</p> : null}
              <span className="text-caption text-fg-muted">{t("ops.assets.byWhen", { name: entry.by || t("ops.common.notSet"), when: formatDayTime(entry.at, intlLocale, zone) })}</span>
            </li>
          ))}
        </ol>
      </Section>
      {dialog === "give" || dialog === "giveOn" ? (
        <FormDialog open title={t(dialog === "give" ? "ops.assets.giveTitle" : "ops.assets.giveOnTitle", { name: asset.name })} onClose={() => setDialog(null)}>
          <GiveForm asset={asset} sites={sites} again={dialog === "giveOn"} onDone={() => setDialog(null)} />
        </FormDialog>
      ) : null}
      {dialog === "takeBack" ? (
        <FormDialog open title={t("ops.assets.takeBackTitle", { name: asset.name })} onClose={() => setDialog(null)}>
          <TakeBackForm asset={asset} onDone={() => setDialog(null)} />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        open={dialog === "remove"}
        title={t("ops.assets.deleteTitle", { name: asset.name })}
        message={t("ops.assets.deleteMessage")}
        confirmLabel={t("ops.assets.deleteConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={() => setDialog(null)}
        onConfirm={() => action.run(() => deleteAsset({ id: asset.id }), () => router.push(back))}
      />
    </div>
  );
}

function GiveForm({ asset, sites, again, onDone }: { asset: Asset; sites: Option[] | null; again: boolean; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const form = useServerForm(giveSchema);
  const [target, setTarget] = useState<GiveTarget>("site");
  const [site, setSite] = useState("");
  const [people, setPeople] = useState<Option[] | null>([]);
  const [others, setOthers] = useState<Option[] | null>([]);
  const [more, setMore] = useState<string[]>([]);
  const [loading, startLoading] = useTransition();
  useEffect(() => {
    if (!site) return;
    startLoading(async () => {
      const result = await loadAssetPeople({ site, target });
      if (result.ok) setPeople(result.data.filter((person) => person.value !== asset.employeeId));
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setPeople(null);
    });
  }, [site, target, asset.employeeId, locale]);
  useEffect(() => {
    if (again) return;
    startLoading(async () => {
      const result = await loadAvailableAssets();
      if (result.ok) setOthers(result.data.filter((option) => option.value !== asset.id));
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setOthers(null);
    });
  }, [again, asset.id, locale]);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => giveAssets({ ...values, id: asset.id, again, more }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <RadioGroup
        name="target"
        legend={t("ops.assets.giveTo")}
        value={target}
        onValueChange={(value) => setTarget(value as GiveTarget)}
        options={[
          { value: "site", label: t("ops.assets.target.site"), help: t("ops.assets.target.siteHelp") },
          { value: "employee", label: t("ops.assets.target.employee"), help: t("ops.assets.target.employeeHelp") },
        ]}
        error={form.fieldError("target")}
      />
      {sites === null ? <Notice kind="error">{t("ops.assets.sitesFailed")}</Notice> : null}
      <Select
        name="site"
        label={t("ops.assets.whichSite")}
        placeholder={t("ops.common.chooseSite")}
        options={sites ?? []}
        value={site}
        onChange={(event) => setSite(event.target.value)}
        error={form.fieldError("site")}
      />
      {people === null ? <Notice kind="error">{t("ops.assets.peopleFailed")}</Notice> : null}
      {site && people && people.length === 0 && !loading ? (
        <Notice kind="info">{target === "site" ? t("ops.assets.noSupervisors") : t("ops.assets.noEmployees")}</Notice>
      ) : null}
      <Select
        key={`${site}-${target}`}
        name="person"
        label={target === "site" ? t("ops.assets.whichSupervisor") : t("ops.assets.whichEmployee")}
        placeholder={site ? (loading ? t("common.loading") : t("ops.assets.choosePerson")) : t("ops.assets.siteFirst")}
        options={site ? (people ?? []) : []}
        error={form.fieldError("person")}
      />
      {!again && others && others.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-label font-medium text-fg">{t("ops.assets.alsoGive")}</legend>
          <p className="text-body text-fg-muted">{t("ops.assets.alsoGiveHelp")}</p>
          <div className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-control border border-outline p-3">
            {others.map((option) => (
              <Checkbox
                key={option.value}
                label={option.label}
                checked={more.includes(option.value)}
                onChange={(event) => setMore((current) => (event.target.checked ? [...current, option.value] : current.filter((value) => value !== option.value)))}
              />
            ))}
          </div>
        </fieldset>
      ) : null}
      {others === null ? <Notice kind="error">{t("ops.assets.othersFailed")}</Notice> : null}
      <TextArea name="notes" label={t("ops.assets.notes")} optional maxLength={NOTES_MAX} error={form.fieldError("notes")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={again ? t("ops.assets.giveOn") : t("ops.assets.giveNow", { count: 1 + more.length })} busy={form.pending} />
    </form>
  );
}

function TakeBackForm({ asset, onDone }: { asset: Asset; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(notesSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => takeBackAsset({ ...values, id: asset.id }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{t("ops.assets.takeBackHelp", { name: holderOf(asset) || t("ops.common.notSet") })}</p>
      <TextArea name="notes" label={t("ops.assets.notes")} optional maxLength={NOTES_MAX} error={form.fieldError("notes")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={t("ops.assets.takeBack")} busy={form.pending} />
    </form>
  );
}

export function AssetForm({ asset, categories, back, detailBase }: { asset: Asset | null; categories: Option[] | null; back: string; detailBase: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const form = useServerForm(assetSchema);
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState<FilesValue>(filesValueOf(asset?.photos ?? []));
  const options = categories ?? [];
  const withCurrent = asset?.categoryId && !options.some((option) => option.value === asset.categoryId) ? [{ value: asset.categoryId, label: asset.category }, ...options] : options;
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => (busy ? Promise.resolve(undefined) : saveAsset({ ...values, id: asset?.id ?? "", photos: photos.files })),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          router.push(asset ? back : result.data?.id ? `${detailBase}/${result.data.id}` : back);
        },
      )}
      className="flex max-w-3xl flex-col gap-6"
    >
      <Section title={t("ops.assets.about")}>
        <TextField name="name" label={t("ops.assets.name")} help={t("ops.assets.nameHelp")} maxLength={NAME_MAX} defaultValue={asset?.name} error={form.fieldError("name")} />
        <TextField name="serial" label={t("ops.assets.serial")} help={t("ops.assets.serialHelp")} maxLength={SERIAL_MAX} dir="ltr" defaultValue={asset?.serial} error={form.fieldError("serial")} />
        {categories === null ? <Notice kind="error">{t("ops.assets.categoriesFailed")}</Notice> : null}
        {categories && categories.length === 0 ? <Notice kind="info">{t("ops.assets.noCategories")}</Notice> : null}
        <Select name="category" label={t("ops.assets.category")} placeholder={t("ops.assets.chooseCategory")} options={withCurrent} defaultValue={asset?.categoryId} error={form.fieldError("category")} />
        <RadioGroup
          name="condition"
          legend={t("ops.assets.conditionLabel")}
          defaultValue={asset?.condition ?? "good"}
          options={(Object.keys(CONDITIONS) as Condition[]).map((value) => ({ value, label: t(conditionKey(value)) }))}
          error={form.fieldError("condition")}
        />
        <TextArea name="description" label={t("ops.assets.description")} optional maxLength={DESCRIPTION_MAX} rows={3} defaultValue={asset?.description} error={form.fieldError("description")} />
        <FilesField place="asset" label={t("ops.assets.photos")} initial={asset?.photos ?? []} onChange={setPhotos} onBusyChange={setBusy} />
      </Section>
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {t("ops.common.cancel")}
        </Button>
        <Button type="submit" icon={asset ? undefined : Plus} busy={form.pending || busy}>
          {asset ? t("ops.common.saveChanges") : t("ops.pages.assetNew")}
        </Button>
      </ButtonRow>
    </form>
  );
}

/* ------------------------------------------------------------------------------------------ */

export function AssetCategoriesView({
  rows,
  total,
  totalPages,
  filters,
  back,
  can,
}: {
  rows: AssetCategory[];
  total: number;
  totalPages: number;
  filters: CategoryFilters;
  back: string;
  can: { add: boolean; edit: boolean };
}) {
  const { t } = useI18n();
  const action = useAreaAction();
  const list = useListUrl({ search: filters.search, state: filters.state, limit: filters.limit, page: filters.page });
  const [editing, setEditing] = useState<AssetCategory | "new" | null>(null);
  const filtered = Boolean(filters.search || filters.state);
  const clear = () => list.go({ search: "", state: "" });
  const add = can.add ? (
    <Button icon={Plus} onClick={() => setEditing("new")}>
      {t("ops.assets.addCategory")}
    </Button>
  ) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.pages.assetCategories")}
        description={t("ops.assets.categoriesIntro")}
        action={
          <ButtonRow>
            <AreaLink href={back} icon="back" variant="secondary" size="md">
              {t("ops.assets.back")}
            </AreaLink>
            {add}
          </ButtonRow>
        }
      />
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.assets.searchCategories")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("ops.filters.status")}
          value={list.shown.state}
          onChange={(event) => list.go({ state: event.target.value as CategoryFilters["state"] })}
          options={[
            { value: "", label: t("ops.filters.all") },
            { value: "active", label: t("ops.assets.on") },
            { value: "off", label: t("ops.assets.off") },
          ]}
        />
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={Settings2}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : (
              add
            )
          }
        >
          {filtered ? t("ops.assets.categoriesFiltered") : t("ops.assets.categoriesEmpty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.assetCategories")}
          actions={can.edit ? [{ label: t("ops.assets.edit"), accessibleLabel: (row) => t("ops.assets.editCategoryLabel", { name: row.title }), onClick: (row) => setEditing(row) }] : []}
          columns={[
            { key: "title", header: t("ops.assets.categoryName"), primary: true, cell: (row) => <bdi>{row.title}</bdi> },
            {
              key: "state",
              header: t("ops.filters.status"),
              cell: (row) =>
                can.edit ? (
                  <Switch label={row.active ? t("ops.assets.on") : t("ops.assets.off")} checked={row.active} disabled={action.pending} onChange={() => action.run(() => toggleAssetCategory({ id: row.id }))} />
                ) : (
                  <OpsStatus tone={row.active ? "success" : "neutral"} label={row.active ? "ops.assets.on" : "ops.assets.off"} />
                ),
            },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {editing ? (
        <FormDialog open title={editing === "new" ? t("ops.assets.addCategory") : t("ops.assets.editCategoryLabel", { name: editing.title })} onClose={() => setEditing(null)}>
          <CategoryForm category={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function CategoryForm({ category, onDone }: { category: AssetCategory | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(categorySchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveAssetCategory({ ...values, id: category?.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <TextField name="title" label={t("ops.assets.categoryName")} help={t("ops.assets.categoryHelp")} maxLength={50} defaultValue={category?.title} error={form.fieldError("title")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={category ? t("ops.common.saveChanges") : t("ops.assets.addCategory")} busy={form.pending} />
    </form>
  );
}
