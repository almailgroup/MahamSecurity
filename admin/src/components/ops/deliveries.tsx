"use client";

import { Check, PackageCheck, Plus, Settings2, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { DateRange, DialogButtons, SiteFilter } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { DateField, Select, Switch, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import {
  canClose,
  COMMENT_MAX,
  DELIVERY_STATUSES,
  deliverySchema,
  handleSchema,
  kindSchema,
  LANGS,
  nextStep,
  type Delivery,
  type DeliveryFilters,
  type DeliveryKind,
  type DeliveryStatus,
  type KindFilters,
} from "@/lib/ops/deliveries";
import { formatDayTime } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { useServerForm } from "@/lib/use-server-form";
import { createDelivery, handleDelivery, saveDeliveryKind, toggleDeliveryKind } from "@/server/actions/ops-deliveries";

import { FileLinks, FilesField, filesValueOf, OpsStatus, type FilesValue } from "./parts";

const STATUS_TONE = { waitingGuard: "pending", expected: "info", received: "progress", approved: "success", closed: "neutral" } as const;
const statusKey = (status: DeliveryStatus) => `ops.deliveries.status.${status}` as MessageKey;

export function DeliveriesView({
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  kinds,
  sites,
  site,
  can,
  kindsHref,
}: {
  rows: Delivery[];
  total: number;
  totalPages: number;
  filters: DeliveryFilters;
  base: string;
  zone: string;
  kinds: Option[] | null;
  sites: Option[] | null;
  site?: string;
  can: { view: boolean; handle: boolean; kinds: boolean };
  kindsHref: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, kind: filters.kind, site: filters.site, from: filters.from, to: filters.to, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.search || filters.status || filters.kind || filters.site || filters.from || filters.to);
  const clear = () => list.go({ search: "", status: "", kind: "", site: "", from: "", to: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<Delivery>] | [] = can.view
    ? [
        {
          label: t("ops.common.open"),
          accessibleLabel: (row) => t("ops.deliveries.openLabel", { name: row.kind || t("ops.deliveries.detailTitle") }),
          href: (row) => `${base}/${row.id}?from=${back}`,
        },
      ]
    : [];
  const add = can.handle ? (
    <AreaLink href={`${base}/new?from=${back}`} icon="add">
      {t("ops.pages.deliveryNew")}
    </AreaLink>
  ) : can.kinds && kindsHref ? (
    <AreaLink href={kindsHref} icon="forward" variant="secondary">
      {t("ops.pages.deliveryTypes")}
    </AreaLink>
  ) : null;
  const waiting = rows.filter((row) => row.status === "received").length;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.deliveries")} description={site ? t("ops.deliveries.siteIntro", { site }) : t("ops.deliveries.intro")} action={add} />
      {can.handle && waiting > 0 ? <Notice kind="info">{t("ops.deliveries.waitingYou", { count: waiting })}</Notice> : null}
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.deliveries.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("ops.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as DeliveryFilters["status"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(DELIVERY_STATUSES) as DeliveryStatus[]).map((value) => ({ value, label: t(statusKey(value)) }))]}
        />
        {kinds ? (
          <Select label={t("ops.deliveries.kind")} value={list.shown.kind} onChange={(event) => list.go({ kind: event.target.value })} options={[{ value: "", label: t("ops.filters.all") }, ...kinds]} />
        ) : null}
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(change) => list.go(change)} fromLabel={t("ops.deliveries.addedFrom")} toLabel={t("ops.deliveries.addedTo")} />
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={Truck}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : can.handle ? (
              add
            ) : null
          }
        >
          {filtered ? t("ops.deliveries.filtered") : t("ops.deliveries.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.deliveries")}
          actions={actions}
          columns={[
            {
              key: "kind",
              header: t("ops.deliveries.kind"),
              primary: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi>{row.kind || t("ops.common.notSet")}</bdi>
                  <span className="text-caption text-fg-muted">{t(`ops.deliveries.origin.${row.origin}` as MessageKey)}</span>
                </span>
              ),
            },
            ...(site ? [] : [{ key: "site", header: t("ops.common.site"), cell: (row: Delivery) => <bdi>{row.site?.name || t("ops.common.notSet")}</bdi> }]),
            { key: "comment", header: t("ops.deliveries.comment"), cell: (row) => <span className="line-clamp-2 break-words">{row.comment}</span> },
            { key: "employee", header: t("ops.common.employee"), cell: (row) => <bdi>{row.employee?.name || "—"}</bdi> },
            { key: "when", header: t("ops.deliveries.when"), nowrap: true, cell: (row) => formatDayTime(row.expectedAt || row.createdAt, intlLocale, zone) },
            { key: "status", header: t("ops.filters.status"), cell: (row) => <OpsStatus tone={STATUS_TONE[row.status]} label={statusKey(row.status)} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

const ACTIVITY = ["created", "accepted", "reminded", "received", "approved", "completed", "assigned"];
const activityKey = (action: string) => `ops.deliveries.activity.${ACTIVITY.includes(action.toLowerCase()) ? action.toLowerCase() : "updated"}` as MessageKey;

export function DeliveryDetails({ row, zone, canHandle }: { row: Delivery; zone: string; canHandle: boolean }) {
  const { t, intlLocale } = useI18n();
  const [step, setStep] = useState<"approve" | "close" | null>(null);
  const next = canHandle ? nextStep(row) : null;
  return (
    <div className="flex flex-col gap-8">
      {canHandle && canClose(row) ? (
        <ButtonRow>
          {next === "approve" ? (
            <Button variant="secondary" icon={PackageCheck} onClick={() => setStep("close")}>
              {t("ops.deliveries.close")}
            </Button>
          ) : null}
          <Button size="lg" icon={next === "approve" ? Check : PackageCheck} onClick={() => setStep(next ?? "close")}>
            {next === "approve" ? t("ops.deliveries.approve") : t("ops.deliveries.close")}
          </Button>
        </ButtonRow>
      ) : null}
      <Section title={t("ops.deliveries.parcel")}>
        <DetailList
          empty={t("ops.common.notSet")}
          items={[
            { label: t("ops.filters.status"), value: <OpsStatus tone={STATUS_TONE[row.status]} label={statusKey(row.status)} /> },
            { label: t("ops.deliveries.originLabel"), value: t(`ops.deliveries.origin.${row.origin}` as MessageKey) },
            { label: t("ops.deliveries.kind"), value: row.kind },
            { label: t("ops.common.site"), value: row.site?.name ?? "" },
            { label: t("ops.common.employee"), value: row.employee?.name ?? "" },
            { label: t("ops.deliveries.expected"), value: formatDayTime(row.expectedAt, intlLocale, zone) },
            { label: t("ops.deliveries.added"), value: formatDayTime(row.createdAt, intlLocale, zone) },
            ...(row.closedAt ? [{ label: t("ops.deliveries.closedAt"), value: formatDayTime(row.closedAt, intlLocale, zone) }] : []),
          ]}
        />
        <div className="flex flex-col gap-2">
          <h3 className="text-label font-medium text-fg">{t("ops.deliveries.comment")}</h3>
          <p className="whitespace-pre-line break-words text-body text-fg">{row.comment}</p>
        </div>
        <FileLinks files={row.files} />
      </Section>
      <Section title={t("ops.deliveries.historyTitle")}>
        {row.activities.length === 0 ? <p className="text-body text-fg-muted">{t("ops.deliveries.noHistory")}</p> : null}
        <ol className="flex flex-col gap-3">
          {[...row.activities].reverse().map((activity, index) => (
            <li key={`${activity.at}-${index}`} className="flex flex-col gap-1 rounded-control border border-outline p-4">
              <span className="text-body font-medium text-fg">{t(activityKey(activity.action))}</span>
              {activity.comment ? <p className="whitespace-pre-line text-body text-fg">{activity.comment}</p> : null}
              {activity.files.length ? <FileLinks files={activity.files} /> : null}
              <span className="text-caption text-fg-muted">{t("ops.deliveries.byWhen", { name: activity.by || t("ops.common.notSet"), when: formatDayTime(activity.at, intlLocale, zone) })}</span>
            </li>
          ))}
        </ol>
      </Section>
      {step ? (
        <FormDialog open title={step === "approve" ? t("ops.deliveries.approveTitle") : t("ops.deliveries.closeTitle")} onClose={() => setStep(null)}>
          <HandleForm id={row.id} step={step} onDone={() => setStep(null)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function HandleForm({ id, step, onDone }: { id: string; step: "approve" | "close"; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(handleSchema(step));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => handleDelivery({ ...values, id, step }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <TextArea
        name="comment"
        label={step === "approve" ? t("ops.deliveries.handling") : t("ops.deliveries.closeNote")}
        optional={step === "close"}
        help={step === "approve" ? t("ops.deliveries.handlingHelp") : undefined}
        maxLength={COMMENT_MAX}
        error={form.fieldError("comment")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={step === "approve" ? t("ops.deliveries.approve") : t("ops.deliveries.close")} busy={form.pending} />
    </form>
  );
}

export function DeliveryForm({ kinds, now, back }: { kinds: Option[] | null; now: { day: string; time: string }; back: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const form = useServerForm(deliverySchema(now));
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FilesValue>(filesValueOf([]));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => (busy ? Promise.resolve(undefined) : createDelivery({ ...values, files: files.files })),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          router.push(back);
        },
      )}
      className="flex max-w-3xl flex-col gap-6"
    >
      <Section title={t("ops.deliveries.parcel")}>
        {kinds === null ? <Notice kind="error">{t("ops.deliveries.kindsFailed")}</Notice> : null}
        {kinds && kinds.length === 0 ? <Notice kind="info">{t("ops.deliveries.noKinds")}</Notice> : null}
        <Select name="kind" label={t("ops.deliveries.kind")} placeholder={t("ops.deliveries.chooseKind")} options={kinds ?? []} error={form.fieldError("kind")} />
        <div className="grid gap-5 sm:grid-cols-2">
          <DateField name="date" label={t("ops.deliveries.expectedDay")} min={now.day} defaultValue={now.day} error={form.fieldError("date")} />
          <TextField name="time" type="time" label={t("ops.deliveries.expectedTime")} help={t("ops.deliveries.timeHelp")} error={form.fieldError("time")} />
        </div>
        <TextArea name="comment" label={t("ops.deliveries.comment")} help={t("ops.deliveries.commentHelp")} maxLength={COMMENT_MAX} rows={4} error={form.fieldError("comment")} />
        <FilesField place="delivery" label={t("ops.deliveries.files")} onChange={setFiles} onBusyChange={setBusy} error={form.fieldError("files")} />
        <input type="hidden" name="fileCount" value={String(files.files.length)} />
      </Section>
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {t("ops.common.cancel")}
        </Button>
        <Button type="submit" icon={Plus} busy={form.pending || busy}>
          {t("ops.pages.deliveryNew")}
        </Button>
      </ButtonRow>
    </form>
  );
}

/* ------------------------------------------------------------------------------------------ */

export function DeliveryKindsView({
  rows,
  total,
  totalPages,
  filters,
  back,
  can,
}: {
  rows: DeliveryKind[];
  total: number;
  totalPages: number;
  filters: KindFilters;
  back: string;
  can: { add: boolean; edit: boolean };
}) {
  const { t, locale } = useI18n();
  const action = useAreaAction();
  const list = useListUrl({ search: filters.search, state: filters.state, limit: filters.limit, page: filters.page });
  const [editing, setEditing] = useState<DeliveryKind | "new" | null>(null);
  const filtered = Boolean(filters.search || filters.state);
  const clear = () => list.go({ search: "", state: "" });
  const name = (row: DeliveryKind) => row.title[locale as "en" | "ar"] || row.title.en;
  const add = can.add ? (
    <Button icon={Plus} onClick={() => setEditing("new")}>
      {t("ops.deliveries.addKind")}
    </Button>
  ) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("ops.pages.deliveryTypes")}
        description={t("ops.deliveries.kindsIntro")}
        action={
          <ButtonRow>
            <AreaLink href={back} icon="back" variant="secondary" size="md">
              {t("ops.deliveries.back")}
            </AreaLink>
            {add}
          </ButtonRow>
        }
      />
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.deliveries.searchKinds")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("ops.filters.status")}
          value={list.shown.state}
          onChange={(event) => list.go({ state: event.target.value as KindFilters["state"] })}
          options={[
            { value: "", label: t("ops.filters.all") },
            { value: "active", label: t("ops.deliveries.kindOn") },
            { value: "off", label: t("ops.deliveries.kindOffLabel") },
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
          {filtered ? t("ops.deliveries.kindsFiltered") : t("ops.deliveries.kindsEmpty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.deliveryTypes")}
          actions={can.edit ? [{ label: t("ops.deliveries.editKind"), accessibleLabel: (row) => t("ops.deliveries.editKindLabel", { name: name(row) }), onClick: (row) => setEditing(row) }] : []}
          columns={[
            { key: "name", header: t("ops.deliveries.kindName"), primary: true, cell: (row) => <bdi>{name(row)}</bdi> },
            {
              key: "state",
              header: t("ops.filters.status"),
              cell: (row) =>
                can.edit ? (
                  <Switch
                    label={row.active ? t("ops.deliveries.kindOn") : t("ops.deliveries.kindOffLabel")}
                    checked={row.active}
                    disabled={action.pending}
                    onChange={() => action.run(() => toggleDeliveryKind({ id: row.id }))}
                  />
                ) : (
                  <OpsStatus tone={row.active ? "success" : "neutral"} label={row.active ? "ops.deliveries.kindOn" : "ops.deliveries.kindOffLabel"} />
                ),
            },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {editing ? (
        <FormDialog open title={editing === "new" ? t("ops.deliveries.addKind") : t("ops.deliveries.editKindLabel", { name: name(editing) })} onClose={() => setEditing(null)}>
          <KindForm kind={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function KindForm({ kind, onDone }: { kind: DeliveryKind | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(kindSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveDeliveryKind({ ...values, id: kind?.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg-muted">{t("ops.deliveries.kindHelp")}</p>
      {LANGS.map((lang) => (
        <TextField
          key={lang}
          name={lang}
          label={t(`ops.deliveries.kindIn.${lang}` as MessageKey)}
          dir={lang === "ar" || lang === "ur" ? "rtl" : "ltr"}
          maxLength={50}
          defaultValue={kind?.title[lang]}
          error={form.fieldError(lang)}
        />
      ))}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={kind ? t("ops.common.saveChanges") : t("ops.deliveries.addKind")} busy={form.pending} />
    </form>
  );
}
