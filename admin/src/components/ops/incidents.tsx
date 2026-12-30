"use client";

import { History, MessageSquareReply, Pencil, Plus, Siren, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { ExportButtons } from "@/components/comms/export-buttons";
import { DateRange, DialogButtons, PlaceLink, SiteFilter } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, DateField, RadioGroup, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import type { PanelName } from "@/config/company-panel";
import { errorText } from "@/lib/action-result";
import {
  ADDRESS_MAX,
  canGiveToSite,
  DESCRIPTION_MAX,
  FILED_BY,
  INCIDENT_STATUSES,
  incidentSchema,
  NOTES_MAX,
  REPLY_MAX,
  replySchema,
  assignSchema,
  SUBJECT_MAX,
  type AssignmentEntry,
  type FiledBy,
  type Incident,
  type IncidentFilters,
  type IncidentReply,
  type IncidentStatus,
} from "@/lib/ops/incidents";
import { formatDayTime } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import {
  assignIncident,
  deleteIncident,
  exportIncidents,
  loadIncidentHistory,
  loadIncidentRoleUsers,
  replyToIncident,
  saveIncident,
} from "@/server/actions/ops-incidents";

import { FileLinks, FilesField, filesValueOf, OpsStatus, useRefreshOn, type FilesValue } from "./parts";

/** Notification types that change incident lists (CREATED 33, SITE_RESPONSE 25, COMPANY_RESPONSE 34, ASSIGNED 52). */
const INCIDENT_EVENTS = [33, 25, 34, 52] as const;

const STATUS_TONE = { pending: "pending", underInvestigation: "progress", close: "success" } as const;

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  return <OpsStatus tone={STATUS_TONE[status]} label={`ops.incidents.status.${status}` as MessageKey} />;
}

const filedKey = (filed: FiledBy) => `ops.incidents.filedBy.${filed}` as MessageKey;

/** "Night desk: Haya, Fahad" or "Site management: Sharq Pearl Residence" or "Not given to anyone". */
function useAssignedText() {
  const { t } = useI18n();
  return (row: Incident) => {
    const names = row.assignedUsers.map((user) => user.name).join(", ");
    if (row.assignType === 6) return t("ops.incidents.toSite", { name: names || row.site?.name || "" });
    if (row.assignedRole || names) return [row.assignedRole?.name, names].filter(Boolean).join(": ");
    return t("ops.incidents.notAssigned");
  };
}

function whoFiled(row: Incident) {
  return row.filedBy === "site" ? row.site?.name : row.filedBy === "supervisor" ? row.supervisor?.name : row.employee?.name;
}

export type IncidentListCan = { export: boolean; file: boolean };

/** Incident reports: one list with "Filed by", search, status, site, person and dates; rows open the report. */
export function IncidentsView({
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  sites,
  employees,
  supervisors,
  site,
  can,
}: {
  rows: Incident[];
  total: number;
  totalPages: number;
  filters: IncidentFilters;
  base: string;
  zone: string;
  sites: Option[] | null;
  employees: Option[] | null;
  supervisors: Option[] | null;
  site?: string;
  can: IncidentListCan;
}) {
  const { t, intlLocale } = useI18n();
  useRefreshOn(INCIDENT_EVENTS, rows);
  const assigned = useAssignedText();
  const list = useListUrl({
    search: filters.search,
    filed: filters.filed,
    status: filters.status,
    site: filters.site,
    employee: filters.employee,
    supervisor: filters.supervisor,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.filed || filters.status || filters.site || filters.employee || filters.supervisor || filters.from || filters.to);
  const clear = () => list.go({ search: "", filed: "", status: "", site: "", employee: "", supervisor: "", from: "", to: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<Incident>] = [
    { label: t("ops.common.open"), accessibleLabel: (row) => t("ops.incidents.openLabel", { name: row.subject }), href: (row) => `${base}/${row.id}?from=${back}` },
  ];
  const addLink = can.file ? (
    <AreaLink href={`${base}/new`} icon="add">
      {t("ops.incidents.add")}
    </AreaLink>
  ) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.incidents")} description={site ? t("ops.incidents.siteIntro", { site }) : t("ops.incidents.intro")} action={addLink} />
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.incidents.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("ops.incidents.filedByLabel")}
          value={list.shown.filed}
          onChange={(event) => list.go({ filed: event.target.value as IncidentFilters["filed"], supervisor: "" })}
          options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(FILED_BY) as FiledBy[]).map((value) => ({ value, label: t(filedKey(value)) }))]}
        />
        <Select
          label={t("ops.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as IncidentFilters["status"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...INCIDENT_STATUSES.map((value) => ({ value, label: t(`ops.incidents.status.${value}` as MessageKey) }))]}
        />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        {employees ? (
          <Select
            label={t("ops.common.employee")}
            value={list.shown.employee}
            onChange={(event) => list.go({ employee: event.target.value })}
            options={[{ value: "", label: t("ops.filters.everyone") }, ...employees]}
          />
        ) : null}
        {supervisors && filters.filed === "supervisor" ? (
          <Select
            label={t("ops.common.supervisor")}
            value={list.shown.supervisor}
            onChange={(event) => list.go({ supervisor: event.target.value })}
            options={[{ value: "", label: t("ops.filters.everyone") }, ...supervisors]}
          />
        ) : null}
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(change) => list.go(change)} fromLabel={t("ops.incidents.reportedFrom")} toLabel={t("ops.incidents.reportedTo")} />
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {can.export ? (
        <div className="flex flex-col gap-2">
          <ExportButtons onExport={(format) => exportIncidents({ format, filters })} />
          <p className="text-caption text-fg-muted">{t("ops.incidents.exportNote")}</p>
        </div>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={Siren}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : (
              addLink
            )
          }
        >
          {filtered ? t("ops.incidents.filtered") : t("ops.incidents.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.incidents")}
          actions={actions}
          columns={[
            {
              key: "subject",
              header: t("ops.incidents.subject"),
              primary: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi className="break-words">{row.subject}</bdi>
                  {row.type?.name ? <span className="text-caption text-fg-muted">{row.type.name}</span> : null}
                </span>
              ),
            },
            {
              key: "filed",
              header: t("ops.incidents.filedByLabel"),
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi>{whoFiled(row) || t("ops.common.notSet")}</bdi>
                  <span className="text-caption text-fg-muted">{t(filedKey(row.filedBy))}</span>
                </span>
              ),
            },
            ...(site ? [] : [{ key: "site", header: t("ops.common.site"), cell: (row: Incident) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("ops.common.notSet")) }]),
            { key: "when", header: t("ops.incidents.happened"), nowrap: true, cell: (row) => formatDayTime(row.happenedAt || row.createdAt, intlLocale, zone) },
            { key: "assigned", header: t("ops.incidents.assignedTo"), cell: (row) => <bdi className="break-words">{assigned(row)}</bdi> },
            { key: "status", header: t("ops.filters.status"), cell: (row) => <IncidentStatusBadge status={row.status} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* One report                                                                                 */
/* ------------------------------------------------------------------------------------------ */

export type IncidentCan = { reply: boolean; assign: boolean; history: boolean; change: boolean };

function Thread({ title, entries, zone, empty }: { title: string; entries: IncidentReply[]; zone: string; empty: string }) {
  const { t, intlLocale } = useI18n();
  return (
    <Section title={title}>
      {entries.length === 0 ? (
        <p className="text-body text-fg-muted">{empty}</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {[...entries].reverse().map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="flex flex-col gap-2 rounded-control border border-outline p-4">
              <div className="flex flex-wrap items-center gap-3">
                <IncidentStatusBadge status={entry.action} />
                <span className="text-caption text-fg-muted">{formatDayTime(entry.at, intlLocale, zone)}</span>
              </div>
              {entry.text ? <p className="whitespace-pre-line break-words text-body text-fg">{entry.text}</p> : null}
              {entry.files.length > 0 ? <FileLinks files={entry.files} /> : null}
            </li>
          ))}
        </ol>
      )}
      {entries.length === 0 ? null : <span className="sr-only">{t("ops.incidents.newestFirst")}</span>}
    </Section>
  );
}

export function IncidentDetails({
  row,
  zone,
  panel,
  base,
  back,
  roles,
  sites,
  can,
}: {
  row: Incident;
  zone: string;
  panel: PanelName;
  base: string;
  back: string;
  roles: Option[] | null;
  sites: Option[] | null;
  can: IncidentCan;
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  const action = useAreaAction();
  useRefreshOn(INCIDENT_EVENTS, row);
  const assigned = useAssignedText();
  const [dialog, setDialog] = useState<"reply" | "assign" | "history" | "delete" | null>(null);
  const close = () => setDialog(null);
  const place = row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng, address: row.address } : null;
  return (
    <div className="flex flex-col gap-8">
      {can.reply || can.assign || can.history || can.change ? (
        <ButtonRow>
          {can.change ? (
            <Button variant="danger" icon={Trash2} onClick={() => setDialog("delete")}>
              {t("ops.incidents.delete")}
            </Button>
          ) : null}
          {can.history ? (
            <Button variant="secondary" icon={History} onClick={() => setDialog("history")}>
              {t("ops.incidents.history")}
            </Button>
          ) : null}
          {can.change ? (
            <AreaLink href={`${base}/${row.id}/edit?from=${encodeURIComponent(back)}`} icon="edit" variant="secondary">
              {t("ops.incidents.edit")}
            </AreaLink>
          ) : null}
          {can.assign ? (
            <Button variant={can.reply ? "secondary" : "primary"} icon={UserPlus} onClick={() => setDialog("assign")}>
              {t("ops.incidents.assign")}
            </Button>
          ) : null}
          {can.reply ? (
            <Button icon={MessageSquareReply} onClick={() => setDialog("reply")}>
              {t("ops.incidents.reply")}
            </Button>
          ) : null}
        </ButtonRow>
      ) : null}
      <Section title={t("ops.incidents.report")}>
        <DetailList
          empty={t("ops.common.notSet")}
          items={[
            { label: t("ops.incidents.type"), value: row.type?.name ?? "" },
            { label: t("ops.incidents.filedByLabel"), value: `${whoFiled(row) ?? ""}${whoFiled(row) ? " · " : ""}${t(filedKey(row.filedBy))}` },
            ...(panel === "company" ? [{ label: t("ops.common.site"), value: row.site?.name ?? "" }] : []),
            ...(row.employee && row.filedBy !== "employee" ? [{ label: t("ops.common.employee"), value: row.employee.name }] : []),
            { label: t("ops.incidents.happened"), value: row.happenedAt ? formatDayTime(row.happenedAt, intlLocale, zone) : t("ops.incidents.noTime") },
            { label: t("ops.incidents.reported"), value: formatDayTime(row.createdAt, intlLocale, zone) },
            { label: t("ops.incidents.where"), value: place ? <PlaceLink place={place} /> : row.address },
          ]}
        />
        <div className="flex flex-col gap-2">
          <h3 className="text-label font-medium text-fg">{t("ops.incidents.description")}</h3>
          <p className="whitespace-pre-line break-words text-body text-fg">{row.description}</p>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-label font-medium text-fg">{t("ops.files.label")}</h3>
          <FileLinks files={row.files} />
        </div>
      </Section>
      <Section title={t("ops.incidents.progress")}>
        <DetailList
          empty={t("ops.common.notSet")}
          items={[
            { label: t("ops.incidents.companyStatus"), value: <IncidentStatusBadge status={row.status} /> },
            { label: t("ops.incidents.siteStatus"), value: <IncidentStatusBadge status={row.siteStatus} /> },
            { label: t("ops.incidents.assignedTo"), value: assigned(row) },
          ]}
        />
        {!can.reply && panel === "company" && row.assignType === 6 && row.status !== "close" ? <Notice kind="info">{t("ops.incidents.siteAnswers")}</Notice> : null}
      </Section>
      <Thread title={t("ops.incidents.companyReplies")} entries={row.companyReplies} zone={zone} empty={t("ops.incidents.noReplies")} />
      <Thread title={t("ops.incidents.siteReplies")} entries={row.siteReplies} zone={zone} empty={t("ops.incidents.noReplies")} />

      {dialog === "reply" ? (
        <FormDialog open title={t("ops.incidents.replyTitle", { name: row.subject })} onClose={close}>
          <ReplyForm id={row.id} onDone={close} />
        </FormDialog>
      ) : null}
      {dialog === "assign" ? (
        <FormDialog open title={t("ops.incidents.assignTitle", { name: row.subject })} onClose={close}>
          <AssignForm row={row} roles={roles} sites={sites} onDone={close} />
        </FormDialog>
      ) : null}
      {dialog === "history" ? <HistoryDialog row={row} zone={zone} onClose={close} /> : null}
      <ConfirmDialog
        open={dialog === "delete"}
        title={t("ops.incidents.deleteTitle", { name: row.subject })}
        message={t("ops.incidents.deleteMessage")}
        confirmLabel={t("ops.incidents.deleteConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={close}
        onConfirm={() => action.run(() => deleteIncident({ id: row.id }), () => router.push(back))}
      />
    </div>
  );
}

function ReplyForm({ id, onDone }: { id: string; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(replySchema);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FilesValue>(filesValueOf([]));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => (busy ? Promise.resolve(undefined) : replyToIncident({ ...values, id, files: files.files })),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <RadioGroup
        name="action"
        legend={t("ops.incidents.replyAction")}
        defaultValue="underInvestigation"
        error={form.fieldError("action")}
        options={[
          { value: "underInvestigation", label: t("ops.incidents.status.underInvestigation"), help: t("ops.incidents.keepOpenHelp") },
          { value: "close", label: t("ops.incidents.status.close"), help: t("ops.incidents.closeHelp") },
        ]}
      />
      <TextArea name="response" label={t("ops.incidents.replyText")} help={t("ops.incidents.replyHelp", { max: REPLY_MAX })} maxLength={REPLY_MAX} error={form.fieldError("response")} />
      <FilesField place="incident" onChange={setFiles} onBusyChange={setBusy} />
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={t("ops.incidents.sendReply")} busy={form.pending || busy} />
    </form>
  );
}

function AssignForm({ row, roles, sites, onDone }: { row: Incident; roles: Option[] | null; sites: Option[] | null; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const form = useServerForm(assignSchema);
  const toSite = canGiveToSite(row);
  const [type, setType] = useState(toSite ? "" : "4");
  const [role, setRole] = useState("");
  const [people, setPeople] = useState<Option[] | null>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [loading, startLoading] = useTransition();
  useEffect(() => {
    if (!role) return;
    startLoading(async () => {
      const result = await loadIncidentRoleUsers({ roleId: role });
      if (result.ok) setPeople(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else {
        setPeople(null);
        toast.error(errorText(result.error, t));
      }
    });
  }, [role, locale, t, toast]);
  const roleName = roles?.find((option) => option.value === role)?.label ?? "";
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => assignIncident({ ...values, id: row.id, users: chosen, roleName }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <RadioGroup
        name="assignType"
        legend={t("ops.incidents.assignTo")}
        value={type}
        onValueChange={setType}
        error={form.fieldError("assignType")}
        options={[
          { value: "4", label: t("ops.incidents.toRole"), help: t("ops.incidents.toRoleHelp") },
          ...(toSite ? [{ value: "6", label: t("ops.incidents.toSiteOption"), help: t("ops.incidents.toSiteHelp") }] : []),
        ]}
      />
      {type === "4" ? (
        <>
          {roles === null ? <Notice kind="error">{t("ops.incidents.rolesFailed")}</Notice> : null}
          {roles && roles.length === 0 ? <Notice kind="info">{t("ops.incidents.noRoles")}</Notice> : null}
          <Select
            name="roleId"
            label={t("ops.incidents.role")}
            placeholder={t("ops.incidents.chooseRole")}
            options={roles ?? []}
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setChosen([]);
              setPeople([]);
            }}
            error={form.fieldError("roleId")}
          />
          {role ? (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-2 text-label font-medium text-fg">{t("ops.incidents.people")}</legend>
              <p className="text-body text-fg-muted">{t("ops.incidents.peopleHelp")}</p>
              {loading ? <p className="text-body text-fg-muted">{t("common.loading")}</p> : null}
              {people === null ? <Notice kind="error">{t("ops.incidents.peopleFailed")}</Notice> : null}
              {!loading && people && people.length === 0 ? <p className="text-body text-fg-muted">{t("ops.incidents.noPeople")}</p> : null}
              {(people ?? []).map((option) => (
                <Checkbox
                  key={option.value}
                  label={option.label}
                  checked={chosen.includes(option.value)}
                  onChange={(event) => setChosen((current) => (event.target.checked ? [...current, option.value] : current.filter((value) => value !== option.value)))}
                />
              ))}
            </fieldset>
          ) : null}
          <input type="hidden" name="site" value="" />
        </>
      ) : null}
      {type === "6" ? (
        row.site ? (
          <>
            <input type="hidden" name="site" value={row.site.id} />
            <p className="text-body text-fg">{t("ops.incidents.siteFixed", { site: row.site.name })}</p>
          </>
        ) : (
          <Select name="site" label={t("ops.common.site")} placeholder={t("ops.common.chooseSite")} options={sites ?? []} error={form.fieldError("site")} />
        )
      ) : null}
      {type !== "4" ? <input type="hidden" name="roleId" value="" /> : null}
      <TextArea name="notes" label={t("ops.incidents.assignNotes")} optional maxLength={NOTES_MAX} error={form.fieldError("notes")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={t("ops.incidents.assign")} busy={form.pending} />
    </form>
  );
}

function HistoryDialog({ row, zone, onClose }: { row: Incident; zone: string; onClose: () => void }) {
  const { t, intlLocale, locale } = useI18n();
  const [entries, setEntries] = useState<AssignmentEntry[] | null | "failed">(null);
  const [, start] = useTransition();
  useEffect(() => {
    start(async () => {
      const result = await loadIncidentHistory({ id: row.id });
      if (result.ok) setEntries(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setEntries("failed");
    });
  }, [row.id, locale]);
  return (
    <FormDialog open title={t("ops.incidents.historyTitle", { name: row.subject })} onClose={onClose}>
      <div className="flex flex-col gap-5">
        {entries === null ? <p className="text-body text-fg-muted">{t("common.loading")}</p> : null}
        {entries === "failed" ? <Notice kind="error">{t("ops.incidents.historyFailed")}</Notice> : null}
        {Array.isArray(entries) && entries.length === 0 ? <p className="text-body text-fg-muted">{t("ops.incidents.historyEmpty")}</p> : null}
        {Array.isArray(entries) && entries.length > 0 ? (
          <ol className="flex flex-col gap-3">
            {entries.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="flex flex-col gap-1 rounded-control border border-outline p-4">
                <span className="text-body font-medium text-fg">
                  {entry.action === "REASSIGNED" ? t("ops.incidents.historyReassigned") : t("ops.incidents.historyAssigned")}
                  {entry.role ? ` · ${entry.role}` : ""}
                </span>
                <span className="text-body text-fg">{entry.to.join(", ") || t("ops.incidents.wholeRole")}</span>
                <span className="text-caption text-fg-muted">
                  {t("ops.incidents.historyBy", { name: entry.by || t("ops.common.notSet"), when: formatDayTime(entry.at, intlLocale, zone) })}
                </span>
                {entry.notes ? <p className="whitespace-pre-line text-body text-fg-muted">{entry.notes}</p> : null}
              </li>
            ))}
          </ol>
        ) : null}
        <ButtonRow>
          <Button variant="secondary" onClick={onClose}>
            {t("ops.common.close")}
          </Button>
        </ButtonRow>
      </div>
    </FormDialog>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* File or change a report (site management)                                                  */
/* ------------------------------------------------------------------------------------------ */

export function IncidentForm({
  row,
  types,
  now,
  zone,
  back,
  initial,
}: {
  row: Incident | null;
  types: Option[] | null;
  now: { day: string; time: string };
  zone: string;
  back: string;
  initial?: { date: string; time: string };
}) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const form = useServerForm(incidentSchema(now));
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FilesValue>(filesValueOf(row?.files ?? []));
  const typeOptions = types ?? [];
  // A report whose type was turned off still shows it, so saving does not change it by surprise.
  if (row?.type && !typeOptions.some((option) => option.value === row.type?.id)) typeOptions.push({ value: row.type.id, label: row.type.name });
  void zone;
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => (busy ? Promise.resolve(undefined) : saveIncident({ ...values, id: row?.id ?? "", files: files.files })),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          router.push(back);
        },
      )}
      className="flex max-w-3xl flex-col gap-6"
    >
      <Section title={t("ops.incidents.whatHappened")}>
        {types === null ? <Notice kind="error">{t("ops.incidents.typesFailed")}</Notice> : null}
        <Select name="typeId" label={t("ops.incidents.type")} placeholder={t("ops.incidents.chooseType")} options={typeOptions} defaultValue={row?.type?.id ?? ""} error={form.fieldError("typeId")} />
        <div className="grid gap-5 sm:grid-cols-2">
          <DateField name="date" label={t("ops.incidents.date")} max={now.day} defaultValue={initial?.date ?? now.day} error={form.fieldError("date")} />
          <TextField name="time" type="time" label={t("ops.incidents.time")} help={t("ops.incidents.timeHelp")} defaultValue={initial?.time ?? now.time} error={form.fieldError("time")} />
        </div>
        <TextField name="subject" label={t("ops.incidents.subject")} help={t("ops.incidents.subjectHelp", { max: SUBJECT_MAX })} maxLength={SUBJECT_MAX} defaultValue={row?.subject} error={form.fieldError("subject")} />
        <TextArea name="description" label={t("ops.incidents.description")} help={t("ops.incidents.descriptionHelp", { max: DESCRIPTION_MAX })} maxLength={DESCRIPTION_MAX} rows={6} defaultValue={row?.description} error={form.fieldError("description")} />
      </Section>
      <Section title={t("ops.incidents.where")} description={t("ops.incidents.whereHelp")}>
        <TextField name="address" label={t("ops.incidents.address")} optional maxLength={ADDRESS_MAX} defaultValue={row?.address} error={form.fieldError("address")} />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="lat" label={t("ops.incidents.lat")} optional inputMode="decimal" dir="ltr" defaultValue={row?.lat ?? ""} error={form.fieldError("lat")} />
          <TextField name="lng" label={t("ops.incidents.lng")} optional inputMode="decimal" dir="ltr" defaultValue={row?.lng ?? ""} error={form.fieldError("lng")} />
        </div>
      </Section>
      <Section title={t("ops.files.label")}>
        <FilesField place="incident" initial={row?.files ?? []} label={t("ops.incidents.photosAndFiles")} onChange={setFiles} onBusyChange={setBusy} />
      </Section>
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {t("ops.common.cancel")}
        </Button>
        <Button type="submit" icon={row ? Pencil : Plus} busy={form.pending || busy}>
          {row ? t("ops.common.saveChanges") : t("ops.incidents.add")}
        </Button>
      </ButtonRow>
    </form>
  );
}
