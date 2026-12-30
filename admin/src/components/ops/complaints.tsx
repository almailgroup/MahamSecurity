"use client";

import { MessageSquareReply, MessageSquareWarning, Pencil, Plus, Trash2, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { ExportButtons } from "@/components/comms/export-buttons";
import { DateRange, DialogButtons, SiteFilter } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, RadioGroup, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useToast } from "@/components/ui/toast";
import type { PanelName } from "@/config/company-panel";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import {
  assignChoices,
  complaintAssignSchema,
  complaintReplySchema,
  complaintSchema,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  DESCRIPTION_MAX,
  FILED,
  holderOf,
  NOTES_MAX,
  REPLY_MAX,
  REVIEW,
  SITE_SCOPES,
  SUBJECT_MAX,
  type AssignTo,
  type Complaint,
  type ComplaintFilters,
  type ComplaintPriority,
  type ComplaintStatus,
  type Filed,
  type Review,
} from "@/lib/ops/complaints";
import { formatDayTime } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { assignComplaint, deleteComplaint, exportComplaints, loadComplaintRoleUsers, replyToComplaint, saveComplaint } from "@/server/actions/ops-complaints";

import { FileLinks, FilesField, filesValueOf, OpsStatus, useRefreshOn, type FilesValue } from "./parts";

/** Complaint notifications (new, reply, status, approve, assign, escalate, reminder). */
const COMPLAINT_EVENTS = [8, 9, 14, 16, 17, 40, 41] as const;

const STATUS_TONE = { pending: "pending", inProgress: "progress", resolved: "success", closed: "neutral" } as const;
const PRIORITY_TONE = { low: "neutral", medium: "info", high: "pending", urgent: "danger" } as const;

/** One plain status: "Waiting for the owner", "With Night desk: Haya", "Resolved". */
function useStatusText() {
  const { t } = useI18n();
  return (row: Complaint) => {
    if (row.status === "resolved" || row.status === "closed") return { tone: STATUS_TONE[row.status], text: t(`ops.complaints.status.${row.status}` as MessageKey) };
    const holder = holderOf(row);
    if (holder.kind === "owner") return { tone: "pending" as const, text: t("ops.complaints.waitingOwner") };
    const name = holder.name || t("ops.complaints.someone");
    const text = row.review === "escalated" ? t("ops.complaints.escalatedTo", { name }) : t("ops.complaints.withName", { name });
    return { tone: row.status === "inProgress" ? ("progress" as const) : ("pending" as const), text };
  };
}

function StatusText({ row }: { row: Complaint }) {
  const status = useStatusText()(row);
  return <OpsStatus tone={status.tone} text={status.text} />;
}

export function ComplaintsView({
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  sites,
  panel,
  owner,
  site,
  can,
}: {
  rows: Complaint[];
  total: number;
  totalPages: number;
  filters: ComplaintFilters;
  base: string;
  zone: string;
  sites: Option[] | null;
  panel: PanelName;
  owner: boolean;
  site?: string;
  can: { export: boolean; file: boolean };
}) {
  const { t, intlLocale } = useI18n();
  useRefreshOn(COMPLAINT_EVENTS, rows);
  const company = panel === "company";
  const list = useListUrl({
    filed: filters.filed,
    scope: filters.scope === "own" ? "" : filters.scope,
    search: filters.search,
    status: filters.status,
    review: filters.review,
    priority: filters.priority,
    site: filters.site,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.status || filters.review || filters.priority || filters.site || filters.from || filters.to);
  const clear = () => list.go({ search: "", status: "", review: "", priority: "", site: "", from: "", to: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<Complaint>] = [
    { label: t("ops.common.open"), accessibleLabel: (row) => t("ops.complaints.openLabel", { name: row.subject }), href: (row) => `${base}/${row.id}?from=${back}` },
  ];
  const addLink =
    can.file && filters.scope === "own" ? (
      <AreaLink href={`${base}/new?from=${back}`} icon="add">
        {t("ops.complaints.add")}
      </AreaLink>
    ) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.complaints")} description={site ? t("ops.complaints.siteIntro", { site }) : t("ops.complaints.intro")} action={addLink} />
      {company ? (
        <SegmentedChoice
          name="filed"
          legend={t("ops.complaints.filedLabel")}
          value={list.shown.filed || "all"}
          onValueChange={(value) => list.go({ filed: value === "all" ? "" : (value as Filed), site: "" })}
          options={[{ value: "all", label: t("ops.filters.all") }, ...(Object.keys(FILED) as Filed[]).map((value) => ({ value, label: t(`ops.complaints.filed.${value}` as MessageKey) }))]}
        />
      ) : (
        <SegmentedChoice
          name="scope"
          legend={t("ops.complaints.scopeLabel")}
          value={list.shown.scope || "own"}
          onValueChange={(value) => list.go({ scope: value === "own" ? "" : (value as ComplaintFilters["scope"]) })}
          options={SITE_SCOPES.map((value) => ({ value, label: t(`ops.complaints.scope.${value}` as MessageKey) }))}
        />
      )}
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.complaints.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("ops.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as ComplaintFilters["status"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(COMPLAINT_STATUSES) as ComplaintStatus[]).map((value) => ({ value, label: t(`ops.complaints.status.${value}` as MessageKey) }))]}
        />
        {company && owner ? (
          <Select
            label={t("ops.complaints.reviewLabel")}
            value={list.shown.review}
            onChange={(event) => list.go({ review: event.target.value as ComplaintFilters["review"] })}
            options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(REVIEW) as Review[]).map((value) => ({ value, label: t(`ops.complaints.review.${value}` as MessageKey) }))]}
          />
        ) : null}
        <Select
          label={t("ops.complaints.priorityLabel")}
          value={list.shown.priority}
          onChange={(event) => list.go({ priority: event.target.value as ComplaintFilters["priority"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(COMPLAINT_PRIORITIES) as ComplaintPriority[]).map((value) => ({ value, label: t(`ops.tasks.priority.${value}` as MessageKey) }))]}
        />
        {company && filters.filed ? <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} /> : null}
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(change) => list.go(change)} fromLabel={t("ops.complaints.filedFrom")} toLabel={t("ops.complaints.filedTo")} />
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {can.export ? <ExportButtons onExport={(format) => exportComplaints({ format, filters })} /> : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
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
          {filtered ? t("ops.complaints.filtered") : t("ops.complaints.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.complaints")}
          actions={actions}
          columns={[
            {
              key: "subject",
              header: t("ops.complaints.subject"),
              primary: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi className="break-words">{row.subject}</bdi>
                  {row.number ? (
                    <span className="text-caption text-fg-muted" dir="ltr">
                      {row.number}
                    </span>
                  ) : null}
                </span>
              ),
            },
            ...(company || filters.scope !== "own"
              ? [
                  {
                    key: "filer",
                    header: t("ops.complaints.filedLabel"),
                    cell: (row: Complaint) => (
                      <span className="flex flex-col">
                        <bdi>{row.filer?.name || t("ops.common.notSet")}</bdi>
                        <span className="text-caption text-fg-muted">{t(`ops.complaints.filed.${row.filed}` as MessageKey)}</span>
                      </span>
                    ),
                  },
                ]
              : []),
            { key: "priority", header: t("ops.complaints.priorityLabel"), cell: (row) => <OpsStatus tone={PRIORITY_TONE[row.priority]} label={`ops.tasks.priority.${row.priority}` as MessageKey} /> },
            { key: "status", header: t("ops.filters.status"), cell: (row) => <StatusText row={row} /> },
            { key: "created", header: t("ops.complaints.filedOn"), nowrap: true, cell: (row) => formatDayTime(row.createdAt, intlLocale, zone) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */

type ComplaintCan = { reply: boolean; assign: boolean; edit: boolean; remove: boolean };

const historyKey = (action: string) => {
  const known = ["COMPLAINT_CREATED", "COMPLAINT_UPDATED", "STATUS_CHANGED", "REPLY_ADDED", "REPLY_AND_STATUS_CHANGED", "APPROVED", "ASSIGNED", "REASSIGNED", "ESCALATED", "CLOSED", "GUARD_DEACTIVATED"];
  return `ops.complaints.history.${known.includes(action) ? action : "OTHER"}` as MessageKey;
};

export function ComplaintDetails({
  row,
  zone,
  base,
  back,
  roles,
  supervisors,
  sites,
  can,
}: {
  row: Complaint;
  zone: string;
  base: string;
  back: string;
  roles: Option[] | null;
  supervisors: Option[] | null;
  sites: Option[] | null;
  can: ComplaintCan;
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  const action = useAreaAction();
  useRefreshOn(COMPLAINT_EVENTS, row);
  const [dialog, setDialog] = useState<"reply" | "assign" | "delete" | null>(null);
  const close = () => setDialog(null);
  const holder = holderOf(row);
  return (
    <div className="flex flex-col gap-8">
      {can.reply || can.assign || can.edit || can.remove ? (
        <ButtonRow>
          {can.remove ? (
            <Button variant="danger" icon={Trash2} onClick={() => setDialog("delete")}>
              {t("ops.complaints.delete")}
            </Button>
          ) : null}
          {can.edit ? (
            <AreaLink href={`${base}/${row.id}/edit?from=${encodeURIComponent(back)}`} icon="edit" variant="secondary">
              {t("ops.complaints.edit")}
            </AreaLink>
          ) : null}
          {can.assign ? (
            <Button variant={can.reply ? "secondary" : "primary"} icon={UserCheck} onClick={() => setDialog("assign")}>
              {row.canApprove ? t("ops.complaints.approve") : t("ops.complaints.reassign")}
            </Button>
          ) : null}
          {can.reply ? (
            <Button icon={MessageSquareReply} onClick={() => setDialog("reply")}>
              {t("ops.complaints.reply")}
            </Button>
          ) : null}
        </ButtonRow>
      ) : null}
      {row.viewOnly ? <Notice kind="info">{t("ops.complaints.viewOnly")}</Notice> : null}
      <Section title={t("ops.complaints.complaint")}>
        <DetailList
          empty={t("ops.common.notSet")}
          items={[
            { label: t("ops.filters.status"), value: <StatusText row={row} /> },
            { label: t("ops.complaints.filedLabel"), value: `${row.filer?.name ?? ""} · ${t(`ops.complaints.filed.${row.filed}` as MessageKey)}` },
            { label: t("ops.complaints.filedOn"), value: formatDayTime(row.createdAt, intlLocale, zone) },
            { label: t("ops.complaints.priorityLabel"), value: <OpsStatus tone={PRIORITY_TONE[row.priority]} label={`ops.tasks.priority.${row.priority}` as MessageKey} /> },
            { label: t("ops.complaints.givenTo"), value: holder.kind === "owner" ? t("ops.complaints.waitingOwner") : holder.name },
            { label: t("ops.complaints.notes"), value: row.notes },
          ]}
        />
        <div className="flex flex-col gap-2">
          <h3 className="text-label font-medium text-fg">{t("ops.complaints.description")}</h3>
          <p className="whitespace-pre-line break-words text-body text-fg">{row.description}</p>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-label font-medium text-fg">{t("ops.files.label")}</h3>
          <FileLinks files={row.files} />
        </div>
      </Section>
      {row.reply || row.replyFiles.length ? (
        <Section title={t("ops.complaints.latestReply")}>
          {row.reply ? <p className="whitespace-pre-line break-words text-body text-fg">{row.reply}</p> : null}
          {row.replyFiles.length ? <FileLinks files={row.replyFiles} /> : null}
        </Section>
      ) : null}
      <Section title={t("ops.complaints.historyTitle")}>
        {row.history.length === 0 ? <p className="text-body text-fg-muted">{t("ops.complaints.noHistory")}</p> : null}
        <ol className="flex flex-col gap-3">
          {[...row.history].reverse().map((event, index) => (
            <li key={`${event.at}-${index}`} className="flex flex-col gap-1 rounded-control border border-outline p-4">
              <span className="text-body font-medium text-fg">
                {t(historyKey(event.action))}
                {event.to ? ` · ${event.to}` : ""}
              </span>
              {event.status ? <OpsStatus tone={STATUS_TONE[event.status]} label={`ops.complaints.status.${event.status}` as MessageKey} /> : null}
              {event.reply ? <p className="whitespace-pre-line text-body text-fg">{event.reply}</p> : null}
              {event.notes ? <p className="whitespace-pre-line text-body text-fg-muted">{event.notes}</p> : null}
              <span className="text-caption text-fg-muted">{t("ops.complaints.byWhen", { name: event.by || t("ops.common.notSet"), when: formatDayTime(event.at, intlLocale, zone) })}</span>
            </li>
          ))}
        </ol>
      </Section>
      {dialog === "reply" ? (
        <FormDialog open title={t("ops.complaints.replyTitle", { name: row.subject })} onClose={close}>
          <ReplyForm row={row} onDone={close} />
        </FormDialog>
      ) : null}
      {dialog === "assign" ? (
        <FormDialog open title={row.canApprove ? t("ops.complaints.approveTitle", { name: row.subject }) : t("ops.complaints.reassignTitle", { name: row.subject })} onClose={close}>
          <AssignForm row={row} roles={roles} supervisors={supervisors} sites={sites} onDone={close} />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        open={dialog === "delete"}
        title={t("ops.complaints.deleteTitle", { name: row.subject })}
        message={t("ops.complaints.deleteMessage")}
        confirmLabel={t("ops.complaints.deleteConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={close}
        onConfirm={() => action.run(() => deleteComplaint({ id: row.id }), () => router.push(back))}
      />
    </div>
  );
}

function ReplyForm({ row, onDone }: { row: Complaint; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(complaintReplySchema);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FilesValue>(filesValueOf([]));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => (busy ? Promise.resolve(undefined) : replyToComplaint({ ...values, id: row.id, files: files.files })),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <RadioGroup
        name="status"
        legend={t("ops.complaints.replyStatus")}
        defaultValue={row.status === "inProgress" ? "resolved" : "inProgress"}
        error={form.fieldError("status")}
        options={[
          { value: "inProgress", label: t("ops.complaints.status.inProgress"), help: t("ops.complaints.inProgressHelp") },
          { value: "resolved", label: t("ops.complaints.status.resolved"), help: t("ops.complaints.resolvedHelp") },
        ]}
      />
      <TextArea name="reply" label={t("ops.complaints.replyText")} optional help={t("ops.complaints.replyHelp", { max: REPLY_MAX })} maxLength={REPLY_MAX} error={form.fieldError("reply")} />
      <FilesField place="complaint" onChange={setFiles} onBusyChange={setBusy} />
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={t("ops.complaints.sendReply")} busy={form.pending || busy} />
    </form>
  );
}

function AssignForm({ row, roles, supervisors, sites, onDone }: { row: Complaint; roles: Option[] | null; supervisors: Option[] | null; sites: Option[] | null; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const form = useServerForm(complaintAssignSchema);
  const choices = assignChoices(row.filed);
  const [to, setTo] = useState<AssignTo>("role");
  const [role, setRole] = useState("");
  const [people, setPeople] = useState<Option[] | null>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [loading, startLoading] = useTransition();
  useEffect(() => {
    if (!role) return;
    startLoading(async () => {
      const result = await loadComplaintRoleUsers({ roleId: role });
      if (result.ok) setPeople(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else {
        setPeople(null);
        toast.error(errorText(result.error, t));
      }
    });
  }, [role, locale, t, toast]);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => assignComplaint({ ...values, id: row.id, users: chosen }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      {row.canApprove ? <p className="text-body text-fg-muted">{t("ops.complaints.approveHelp")}</p> : null}
      <RadioGroup
        name="assignTo"
        legend={t("ops.complaints.giveTo")}
        value={to}
        onValueChange={(value) => setTo(value as AssignTo)}
        error={form.fieldError("assignTo")}
        options={choices.map((value) => ({ value, label: t(`ops.complaints.assign.${value}` as MessageKey) }))}
      />
      {to === "role" ? (
        <>
          {roles === null ? <Notice kind="error">{t("ops.complaints.rolesFailed")}</Notice> : null}
          <Select
            name="roleId"
            label={t("ops.complaints.role")}
            placeholder={t("ops.complaints.chooseRole")}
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
              <legend className="mb-2 text-label font-medium text-fg">{t("ops.complaints.people")}</legend>
              <p className="text-body text-fg-muted">{t("ops.complaints.peopleHelp")}</p>
              {loading ? <p className="text-body text-fg-muted">{t("common.loading")}</p> : null}
              {people === null ? <Notice kind="error">{t("ops.complaints.peopleFailed")}</Notice> : null}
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
        </>
      ) : (
        <input type="hidden" name="roleId" value="" />
      )}
      {to === "supervisor" ? (
        <Select name="supervisor" label={t("ops.common.supervisor")} placeholder={t("ops.complaints.choosePerson")} options={supervisors ?? []} error={form.fieldError("supervisor")} />
      ) : (
        <input type="hidden" name="supervisor" value="" />
      )}
      {to === "site" ? <Select name="site" label={t("ops.common.site")} placeholder={t("ops.common.chooseSite")} options={sites ?? []} error={form.fieldError("site")} /> : <input type="hidden" name="site" value="" />}
      <TextArea name="notes" label={t("ops.complaints.notes")} optional maxLength={NOTES_MAX} error={form.fieldError("notes")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("ops.common.cancel")} save={row.canApprove ? t("ops.complaints.approveSave") : t("ops.complaints.reassign")} busy={form.pending} />
    </form>
  );
}

export function ComplaintForm({ row, back, list }: { row: Complaint | null; back: string; list: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const form = useServerForm(complaintSchema);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FilesValue>(filesValueOf(row?.files ?? []));
  const initialKeys = new Set((row?.files ?? []).map((file) => file.key));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) =>
          busy ? Promise.resolve(undefined) : saveComplaint({ ...values, id: row?.id ?? "", files: files.files.filter((file) => !initialKeys.has(file.key)), removed: files.removed.join(",") }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          router.push(row ? back : result.data.id ? `${list}/${result.data.id}` : back);
        },
      )}
      className="flex max-w-3xl flex-col gap-6"
    >
      <Section title={t("ops.complaints.complaint")}>
        <TextField name="subject" label={t("ops.complaints.subject")} help={t("ops.complaints.subjectHelp", { max: SUBJECT_MAX })} maxLength={SUBJECT_MAX} defaultValue={row?.subject} error={form.fieldError("subject")} />
        <TextArea name="description" label={t("ops.complaints.description")} help={t("ops.complaints.descriptionHelp", { max: DESCRIPTION_MAX })} maxLength={DESCRIPTION_MAX} rows={5} defaultValue={row?.description} error={form.fieldError("description")} />
        <Select
          name="priority"
          label={t("ops.complaints.priorityLabel")}
          defaultValue={row?.priority ?? "medium"}
          options={(Object.keys(COMPLAINT_PRIORITIES) as ComplaintPriority[]).map((value) => ({ value, label: t(`ops.tasks.priority.${value}` as MessageKey) }))}
          error={form.fieldError("priority")}
        />
        <FilesField place="complaint" initial={row?.files ?? []} onChange={setFiles} onBusyChange={setBusy} />
      </Section>
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {t("ops.common.cancel")}
        </Button>
        <Button type="submit" icon={row ? Pencil : Plus} busy={form.pending || busy}>
          {row ? t("ops.common.saveChanges") : t("ops.complaints.add")}
        </Button>
      </ButtonRow>
    </form>
  );
}
