"use client";

import { Download, Eye, IdCard, Trash2, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { DetailList } from "@/components/companies/detail-list";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { ExportButtons } from "@/components/comms/export-buttons";
import { DateRange, SiteFilter } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import type { QrPicture } from "@/lib/people/qr";
import { visitState, type ScanEntry, type Visitor, type VisitorFilters, type VisitorId } from "@/lib/ops/visitors";
import { formatDay, formatDayTime } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { goToSignIn } from "@/lib/use-server-form";
import { deleteVisitor, exportVisitors, loadVisitorId } from "@/server/actions/ops-visitors";

import { OpsStatus } from "./parts";

const STATE_TONE = { waiting: "neutral", inside: "progress", left: "success" } as const;

function VisitState({ row }: { row: Visitor }) {
  const state = visitState(row);
  return <OpsStatus tone={STATE_TONE[state]} label={`ops.visitors.state.${state}` as MessageKey} />;
}

export function VisitorsView({
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  today,
  sites,
  employees,
  site,
  canExport,
}: {
  rows: Visitor[];
  total: number;
  totalPages: number;
  filters: VisitorFilters;
  base: string;
  zone: string;
  today: string;
  sites: Option[] | null;
  employees: Option[] | null;
  site?: string;
  canExport: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    view: filters.view === "today" ? "" : filters.view,
    search: filters.search,
    site: filters.site,
    employee: filters.employee,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.site || filters.employee || filters.view !== "today");
  const clear = () => list.go({ view: "", search: "", site: "", employee: "", from: "", to: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<Visitor>] = [
    { label: t("ops.common.open"), accessibleLabel: (row) => t("ops.visitors.openLabel", { name: row.name }), href: (row) => `${base}/${row.id}?from=${back}` },
  ];
  const view = list.shown.view || "today";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.visitors")} description={site ? t("ops.visitors.siteIntro", { site }) : t("ops.visitors.intro")} />
      <SegmentedChoice
        name="view"
        legend={t("ops.visitors.viewLabel")}
        value={view}
        onValueChange={(value) => list.go({ view: value === "today" ? "" : value })}
        options={[
          { value: "today", label: t("ops.visitors.view.today", { day: formatDay(today, intlLocale) }) },
          { value: "all", label: t("ops.visitors.view.all") },
          { value: "dates", label: t("ops.visitors.view.dates") },
        ]}
      />
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.visitors.search")} help={t("ops.visitors.searchHelp")} value={filters.search} onSearch={(search) => list.go({ search })} />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        {employees ? (
          <Select
            label={t("ops.visitors.registeredBy")}
            value={list.shown.employee}
            onChange={(event) => list.go({ employee: event.target.value })}
            options={[{ value: "", label: t("ops.filters.everyone") }, ...employees]}
          />
        ) : null}
        {view === "dates" ? <DateRange from={list.shown.from} to={list.shown.to} onChange={(change) => list.go(change)} fromLabel={t("ops.visitors.cameFrom")} toLabel={t("ops.visitors.cameTo")} /> : null}
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {canExport ? <ExportButtons onExport={(format) => exportVisitors({ format, filters })} /> : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filters.view === "today" && !filters.search && !filters.site && !filters.employee ? t("ops.visitors.noneToday") : filtered ? t("ops.visitors.filtered") : t("ops.visitors.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.visitors")}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("ops.visitors.name"),
              primary: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi className="break-words">{row.name}</bdi>
                  {row.passId ? (
                    <span className="text-caption text-fg-muted" dir="ltr">
                      {row.passId}
                    </span>
                  ) : null}
                </span>
              ),
            },
            { key: "purpose", header: t("ops.visitors.purpose"), cell: (row) => t(`ops.visitors.purposes.${row.purpose}` as MessageKey) },
            ...(site ? [] : [{ key: "site", header: t("ops.common.site"), cell: (row: Visitor) => <bdi>{row.site?.name || t("ops.common.notSet")}</bdi> }]),
            { key: "in", header: t("ops.visitors.checkIn"), nowrap: true, cell: (row) => formatDayTime(row.checkIn, intlLocale, zone) || t("ops.common.notSet") },
            { key: "out", header: t("ops.visitors.checkOut"), nowrap: true, cell: (row) => formatDayTime(row.checkOut, intlLocale, zone) || "—" },
            { key: "state", header: t("ops.filters.status"), cell: (row) => <VisitState row={row} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

const PNG_SIZE = 512;

function QrSvg({ picture, label }: { picture: QrPicture; label: string }) {
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${picture.size} ${picture.size}`} shapeRendering="crispEdges" className="h-48 w-48 rounded-control border border-outline" xmlns="http://www.w3.org/2000/svg">
      <rect width={picture.size} height={picture.size} fill="#ffffff" />
      <path d={picture.path} fill="#000000" />
    </svg>
  );
}

/** Saves the QR as a PNG (drawn from the server's path; no text or scripts inside). */
async function downloadPng(picture: QrPicture, fileName: string): Promise<boolean> {
  try {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${picture.size} ${picture.size}" width="${PNG_SIZE}" height="${PNG_SIZE}" shape-rendering="crispEdges"><rect width="${picture.size}" height="${picture.size}" fill="#ffffff"/><path d="${picture.path}" fill="#000000"/></svg>`;
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("image"));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = PNG_SIZE;
    canvas.height = PNG_SIZE;
    const context = canvas.getContext("2d");
    if (!context) return false;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, PNG_SIZE, PNG_SIZE);
    URL.revokeObjectURL(url);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return false;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return true;
  } catch {
    return false;
  }
}

function Photos({ urls, label }: { urls: string[]; label: string }) {
  if (urls.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {urls.map((url, index) => (
        <a key={url} href={url} target="_blank" rel="noreferrer noopener" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- stored pictures on the file server */}
          <img src={url} alt={`${label} ${index + 1}`} className="h-32 w-auto max-w-full rounded-control border border-outline object-contain" />
        </a>
      ))}
    </div>
  );
}

export function VisitorDetails({
  visitor,
  scans,
  zone,
  back,
  pass,
  canDelete,
}: {
  visitor: Visitor;
  scans: ScanEntry[] | null;
  zone: string;
  back: string;
  pass: { link: string; picture: QrPicture | null };
  canDelete: boolean;
}) {
  const { t, intlLocale, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const action = useAreaAction();
  const [confirm, setConfirm] = useState(false);
  const [identity, setIdentity] = useState<VisitorId | null>(null);
  const [loading, start] = useTransition();
  const showId = () =>
    start(async () => {
      const result = await loadVisitorId({ id: visitor.id });
      if (result.ok) setIdentity(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else toast.error(errorText(result.error, t));
    });
  const code = visitor.passId || visitor.id;
  return (
    <div className="flex flex-col gap-8">
      {canDelete ? (
        <ButtonRow>
          <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>
            {t("ops.visitors.delete")}
          </Button>
        </ButtonRow>
      ) : null}
      <Section title={t("ops.visitors.visit")}>
        <DetailList
          empty={t("ops.common.notSet")}
          items={[
            { label: t("ops.filters.status"), value: <VisitState row={visitor} /> },
            { label: t("ops.visitors.purpose"), value: visitor.reason ? `${t(`ops.visitors.purposes.${visitor.purpose}` as MessageKey)}: ${visitor.reason}` : t(`ops.visitors.purposes.${visitor.purpose}` as MessageKey) },
            { label: t("ops.common.site"), value: visitor.site?.name ?? "" },
            { label: t("ops.visitors.registeredBy"), value: visitor.employee?.name ?? "" },
            { label: t("ops.visitors.checkIn"), value: formatDayTime(visitor.checkIn, intlLocale, zone) },
            { label: t("ops.visitors.checkOut"), value: formatDayTime(visitor.checkOut, intlLocale, zone) },
            { label: t("ops.visitors.mobile"), value: visitor.mobile, ltr: true },
            { label: t("ops.visitors.email"), value: visitor.email, ltr: true },
            { label: t("ops.visitors.notes"), value: visitor.notes },
          ]}
        />
      </Section>
      <Section title={t("ops.visitors.pass")} description={t("ops.visitors.passHelp")}>
        {pass.picture ? <QrSvg picture={pass.picture} label={t("ops.visitors.qrLabel", { name: visitor.name })} /> : <Notice kind="error">{t("ops.visitors.qrFailed")}</Notice>}
        <p className="break-all text-body text-fg-muted" dir="ltr">
          {pass.link}
        </p>
        {pass.picture ? (
          <ButtonRow>
            <Button
              variant="secondary"
              icon={Download}
              onClick={async () => {
                const done = pass.picture ? await downloadPng(pass.picture, `visitor-pass-${code}.png`) : false;
                if (done) toast.success(t("ops.visitors.qrSaved"));
                else toast.error(t("ops.visitors.qrSaveFailed"));
              }}
            >
              {t("ops.visitors.qrDownload")}
            </Button>
          </ButtonRow>
        ) : null}
      </Section>
      <Section title={t("ops.visitors.identity")} description={t("ops.visitors.identityHelp")}>
        {identity ? (
          <div className="flex flex-col gap-4">
            <DetailList
              empty={t("ops.common.notSet")}
              items={[
                { label: t("ops.visitors.civilId"), value: identity.civilId, ltr: true },
                { label: t("ops.visitors.passport"), value: identity.passport, ltr: true },
              ]}
            />
            <Photos urls={identity.civilPhotos} label={t("ops.visitors.civilPhoto")} />
            <Photos urls={identity.passportPhotos} label={t("ops.visitors.passportPhoto")} />
            {identity.civilPhotos.length + identity.passportPhotos.length === 0 ? <p className="text-body text-fg-muted">{t("ops.visitors.noIdPhotos")}</p> : null}
            <ButtonRow>
              <Button variant="secondary" icon={IdCard} onClick={() => setIdentity(null)}>
                {t("ops.visitors.hideId")}
              </Button>
            </ButtonRow>
          </div>
        ) : (
          <ButtonRow>
            <Button variant="secondary" icon={Eye} busy={loading} onClick={showId}>
              {t("ops.visitors.showId")}
            </Button>
          </ButtonRow>
        )}
      </Section>
      <Section title={t("ops.visitors.vehicles")}>
        {visitor.vehicles.length === 0 ? <p className="text-body text-fg-muted">{t("ops.visitors.noVehicles")}</p> : null}
        <ul className="flex flex-col gap-4">
          {visitor.vehicles.map((vehicle, index) => (
            <li key={`${vehicle.number}-${index}`} className="flex flex-col gap-2">
              <span className="text-body font-medium text-fg" dir="ltr">
                {vehicle.number || t("ops.common.notSet")}
              </span>
              {vehicle.photo ? <Photos urls={[vehicle.photo]} label={t("ops.visitors.vehiclePhoto", { number: vehicle.number })} /> : null}
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t("ops.visitors.scans")}>
        {scans === null ? <Notice kind="error">{t("ops.visitors.scansFailed")}</Notice> : null}
        {scans && scans.length === 0 ? <p className="text-body text-fg-muted">{t("ops.visitors.noScans")}</p> : null}
        {scans && scans.length > 0 ? (
          <ol className="flex flex-col gap-2">
            {scans.map((scan, index) => (
              <li key={`${scan.at}-${index}`} className="flex flex-col rounded-control border border-outline p-3">
                <span className="text-body text-fg">{t("ops.visitors.scanLine", { place: scan.place || t("ops.common.notSet"), name: scan.by || t("ops.common.notSet") })}</span>
                <span className="text-caption text-fg-muted">{formatDayTime(scan.at, intlLocale, zone)}</span>
              </li>
            ))}
          </ol>
        ) : null}
      </Section>
      <ConfirmDialog
        open={confirm}
        title={t("ops.visitors.deleteTitle", { name: visitor.name })}
        message={t("ops.visitors.deleteMessage")}
        confirmLabel={t("ops.visitors.deleteConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => action.run(() => deleteVisitor({ id: visitor.id }), () => router.push(back))}
      />
    </div>
  );
}
