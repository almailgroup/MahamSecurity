"use client";

import { ArrowRight, LifeBuoy, Paperclip, Send, UserCheck, XCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { AttachmentTray } from "@/components/comms/attachment-tray";
import { ExportButtons } from "@/components/comms/export-buttons";
import { useAttachments } from "@/components/comms/use-attachments";
import { OpsStatus, useRefreshOn } from "@/components/ops/parts";
import { DateRange, DialogButtons } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, RadioGroup, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import type { StatusTone } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import type { PanelName } from "@/config/company-panel";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import {
  assignChoices,
  assignTicketSchema,
  COMPANY_TABS,
  createTicketSchema,
  holderOf,
  MESSAGE_MAX,
  NOTES_MAX,
  RAISED,
  raisedOf,
  REVIEWS,
  SITE_TABS,
  STATUSES,
  SUBJECT_MAX,
  ticketFilterValues,
  ticketsFiltered,
  type AssignTo,
  type CompanyTicket,
  type CompanyTicketFilters,
  type DefaultSite,
  type Holder,
  type TicketTab,
} from "@/lib/company-comms/tickets";
import { acceptFor } from "@/lib/media/files";
import { ReviewStatus, TicketStatus } from "@/lib/support/tickets";
import { formatDayTime } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { createTicket, exportCompanyTickets, giveTicket, loadTicketRoleUsers } from "@/server/actions/company-support";
import { closeTicket } from "@/server/actions/support";

/** Notification types that change a ticket list (support 10, 11, 12, 27, 28, 29). */
const SUPPORT_TYPES = [10, 11, 12, 27, 28, 29] as const;

const STATUS_TONE: Record<number, StatusTone> = { [TicketStatus.OPEN]: "pending", [TicketStatus.RESPONDED]: "info", [TicketStatus.CLOSED]: "neutral" };
const STATUS_WORD: Record<number, MessageKey> = {
  [TicketStatus.OPEN]: "companyComms.support.status.open",
  [TicketStatus.RESPONDED]: "companyComms.support.status.responded",
  [TicketStatus.CLOSED]: "companyComms.support.status.closed",
};

/** One plain status sentence: "Waiting for your review", "With Leave desk", "Closed" … */
export function holderText(holder: Holder, t: ReturnType<typeof useI18n>["t"]): string {
  switch (holder.kind) {
    case "role":
      return holder.name ? t("companyComms.support.holder.role", { name: holder.name }) : t("companyComms.support.holder.roleNoName");
    case "supervisor":
      return holder.name ? t("companyComms.support.holder.supervisor", { name: holder.name }) : t("companyComms.support.holder.supervisorNoName");
    case "site":
      return holder.name ? t("companyComms.support.holder.site", { name: holder.name }) : t("companyComms.support.holder.siteNoName");
    default:
      return t(`companyComms.support.holder.${holder.kind}` as MessageKey);
  }
}

export function TicketStatusBadge({ ticket }: { ticket: CompanyTicket }) {
  return <OpsStatus tone={STATUS_TONE[ticket.status] ?? "neutral"} label={STATUS_WORD[ticket.status] ?? "companyComms.support.status.open"} />;
}

/* ---------------------------------------------------------------------------------------------- */
/* The list                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

export function SupportList({
  panel,
  rows,
  total,
  totalPages,
  filters,
  base,
  zone,
  can,
}: {
  panel: PanelName;
  rows: CompanyTicket[];
  total: number;
  totalPages: number;
  filters: CompanyTicketFilters;
  base: string;
  zone: string;
  can: { managed: boolean; export: boolean; create: boolean; approve: boolean; assign: boolean };
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const params = useSearchParams();
  const router = useRouter();
  useRefreshOn(SUPPORT_TYPES, rows);
  const defaultTab: TicketTab = panel === "site" ? "own" : "admin";
  const list = useListUrl(ticketFilterValues(filters, defaultTab));
  const tabs: readonly TicketTab[] = panel === "site" ? SITE_TABS : can.managed ? COMPANY_TABS : ["admin"];
  const ours = filters.tab === "ours";
  const filtered = ticketsFiltered(filters);
  const clear = () => list.go({ raised: "", status: "", review: "", from: "", to: "", search: "" });
  const here = `${base}${params.size ? `?${params.toString()}` : ""}`;
  const open = (row: CompanyTicket) => `${base}/${row.id}?from=${encodeURIComponent(here)}`;
  const createdShown = useRef(false);

  useEffect(() => {
    if (params.get("created") !== "1" || createdShown.current) return;
    createdShown.current = true;
    toast.success(t("companyComms.support.created"));
    const next = new URLSearchParams(params.toString());
    next.delete("created");
    router.replace(`${base}${next.size ? `?${next.toString()}` : ""}`, { scroll: false });
  }, [params, router, base, t, toast]);

  const newLink =
    can.create && (filters.tab === "admin" || filters.tab === "own") ? (
      <AreaLink href={`${base}/new?from=${encodeURIComponent(here)}`} icon="add">
        {panel === "site" ? t("companyComms.support.newToCompany") : t("companyComms.support.newToAdmin")}
      </AreaLink>
    ) : null;

  const giveLabel = (row: CompanyTicket) => (row.reviewStatus === ReviewStatus.PENDING ? t("companyComms.support.give.approve") : t("companyComms.support.give.title"));
  const canGive = (row: CompanyTicket) =>
    row.status !== TicketStatus.CLOSED &&
    row.canApprove &&
    ((row.reviewStatus === ReviewStatus.PENDING && can.approve) || (row.reviewStatus === ReviewStatus.ESCALATED && can.assign));
  const actions: [RowAction<CompanyTicket>] | [RowAction<CompanyTicket>, RowAction<CompanyTicket>] = ours
    ? [
        { label: t("companyComms.support.open"), icon: ArrowRight, href: open, accessibleLabel: (row) => `${t("companyComms.support.open")}: ${row.subject}` },
        {
          label: t("companyComms.support.give.short"),
          icon: UserCheck,
          variant: "ghost",
          hidden: (row) => !canGive(row),
          accessibleLabel: (row) => `${giveLabel(row)}: ${row.subject}`,
          href: (row) => `${base}/${row.id}?give=1&from=${encodeURIComponent(here)}`,
        },
      ]
    : [{ label: t("companyComms.support.open"), icon: ArrowRight, href: open, accessibleLabel: (row) => `${t("companyComms.support.open")}: ${row.subject}` }];

  return (
    <div className="flex flex-col gap-6">
      {newLink ? <div className="flex flex-wrap gap-3">{newLink}</div> : null}
      {tabs.length > 1 ? (
        <SegmentedChoice
          name="tab"
          legend={t("companyComms.support.tabsLabel")}
          value={String(list.shown.tab || defaultTab)}
          onValueChange={(value) => list.go({ tab: value === defaultTab ? "" : value, raised: "", review: "" })}
          options={tabs.map((value) => ({ value, label: t(`companyComms.support.tabs.${value}` as MessageKey) }))}
        />
      ) : null}
      <p className="text-body text-fg-muted">{t(`companyComms.support.tabHelp.${filters.tab}` as MessageKey)}</p>
      <FilterBar label={t("companyComms.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("companyComms.support.results", { count: total })}>
        <DebouncedSearch label={t("companyComms.support.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        {ours ? (
          <Select
            label={t("companyComms.support.raisedLabel")}
            value={String(list.shown.raised ?? "")}
            onChange={(event) => list.go({ raised: event.target.value })}
            options={[{ value: "", label: t("companyComms.filters.everyone") }, ...RAISED.map((value) => ({ value, label: t(`companyComms.support.raised.${value}` as MessageKey) }))]}
          />
        ) : null}
        <Select
          label={t("companyComms.filters.status")}
          value={String(list.shown.status ?? "")}
          onChange={(event) => list.go({ status: event.target.value })}
          options={[{ value: "", label: t("companyComms.filters.all") }, ...STATUSES.map((value) => ({ value, label: t(`companyComms.support.status.${value}` as MessageKey) }))]}
        />
        {ours ? (
          <Select
            label={t("companyComms.support.reviewLabel")}
            value={String(list.shown.review ?? "")}
            onChange={(event) => list.go({ review: event.target.value })}
            options={[{ value: "", label: t("companyComms.filters.all") }, ...REVIEWS.map((value) => ({ value, label: t(`companyComms.support.review.${value}` as MessageKey) }))]}
          />
        ) : null}
        <DateRange
          from={String(list.shown.from ?? "")}
          to={String(list.shown.to ?? "")}
          onChange={(change) => list.go(change)}
          fromLabel={t("companyComms.filters.from")}
          toLabel={t("companyComms.filters.to")}
        />
        <PageSizeSelect label={t("companyComms.filters.pageSize")} value={Number(list.shown.limit)} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {ours && can.export && total > 0 ? <ExportButtons onExport={(format) => exportCompanyTickets({ format, filters: ticketFilterValues(filters, defaultTab) })} /> : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : (
              newLink
            )
          }
        >
          {filtered ? t("companyComms.support.filtered") : t(`companyComms.support.empty.${filters.tab}` as MessageKey)}
        </EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            rows={rows}
            rowKey={(row) => row.id}
            caption={t("companyComms.pages.support")}
            actions={actions}
            columns={[
              {
                key: "subject",
                header: t("companyComms.support.subject"),
                primary: true,
                cell: (row) => (
                  <span className="flex flex-col">
                    <bdi className="break-words">{row.subject || t("support.noSubject")}</bdi>
                    {row.ticketNo ? (
                      <span className="text-caption text-fg-muted" dir="ltr">
                        {row.ticketNo}
                      </span>
                    ) : null}
                  </span>
                ),
              },
              ...(filters.tab !== "admin" && filters.tab !== "own"
                ? [
                    {
                      key: "raisedBy",
                      header: t("companyComms.support.raisedBy"),
                      cell: (row: CompanyTicket) => {
                        const raised = raisedOf(row.userType);
                        return (
                          <span className="flex flex-col">
                            <bdi className="break-words">{row.raisedBy.name || t("support.unknownPerson")}</bdi>
                            {raised ? <span className="text-caption text-fg-muted">{t(`companyComms.support.raised.${raised}` as MessageKey)}</span> : null}
                          </span>
                        );
                      },
                    },
                  ]
                : []),
              { key: "status", header: t("companyComms.filters.status"), cell: (row) => <TicketStatusBadge ticket={row} /> },
              { key: "holder", header: t("companyComms.support.holderLabel"), cell: (row) => <span className="break-words">{holderText(holderOf(row), t)}</span> },
              { key: "created", header: t("companyComms.support.raisedOn"), nowrap: true, cell: (row) => formatDayTime(row.createdAt, intlLocale, zone) },
            ]}
          />
        </div>
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------- */
/* New ticket                                                                                     */
/* ---------------------------------------------------------------------------------------------- */

export function CreateTicketForm({ panel, back }: { panel: PanelName; back: string }) {
  const { t } = useI18n();
  const form = useServerForm(createTicketSchema);
  const files = useAttachments("support");
  const picker = useRef<HTMLInputElement>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={(event) => {
        if (files.uploading) {
          event.preventDefault();
          form.setProblem({ kind: "message", message: t("companyComms.support.waitFiles") });
          return;
        }
        return form.submit((values) => createTicket({ ...values, files: files.keys }))(event);
      }}
      className="flex max-w-2xl flex-col gap-5"
    >
      <p className="text-body text-fg-muted">{panel === "site" ? t("companyComms.support.newToCompanyHelp") : t("companyComms.support.newToAdminHelp")}</p>
      <TextField
        name="subject"
        label={t("companyComms.support.subject")}
        help={t("companyComms.support.subjectHelp", { count: subject.trim().length, max: SUBJECT_MAX })}
        maxLength={SUBJECT_MAX + 20}
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        error={form.fieldError("subject")}
        autoComplete="off"
      />
      <TextArea
        name="message"
        label={t("companyComms.support.message")}
        help={t("companyComms.support.messageHelp", { count: message.trim().length, max: MESSAGE_MAX })}
        rows={6}
        maxLength={MESSAGE_MAX + 50}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        error={form.fieldError("message")}
      />
      <div className="flex flex-col gap-3">
        <AttachmentTray items={files.items} onRemove={files.remove} />
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          accept={acceptFor("support")}
          onChange={(event) => {
            void files.add(event.target.files);
            event.target.value = "";
          }}
        />
        <div>
          <Button variant="secondary" size="md" icon={Paperclip} onClick={() => picker.current?.click()}>
            {t("comms.files.attach")}
          </Button>
        </div>
        <p className="text-caption text-fg-muted">{t("comms.files.supportLimits")}</p>
      </div>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="submit" size="lg" icon={Send} flipIconInRtl busy={form.pending}>
          {t("companyComms.support.send")}
        </Button>
        <AreaLink href={back} variant="secondary">
          {t("companyComms.common.cancel")}
        </AreaLink>
      </ButtonRow>
    </form>
  );
}

/* ---------------------------------------------------------------------------------------------- */
/* One ticket: close and give to someone                                                          */
/* ---------------------------------------------------------------------------------------------- */

export function TicketActions({
  ticket,
  canClose,
  give,
  roles,
  defaults,
}: {
  ticket: CompanyTicket;
  canClose: boolean;
  /** Approve (pending review) or give again (escalated), or nothing. */
  give: "approve" | "assign" | null;
  /** Company roles that can answer tickets; null when they could not be loaded. */
  roles: Option[] | null;
  defaults: DefaultSite | null;
}) {
  const { t } = useI18n();
  const params = useSearchParams();
  const [closing, setClosing] = useState(false);
  const [giving, setGiving] = useState(() => give !== null && params.get("give") === "1");
  const close = useAreaAction();
  const router = useRouter();
  useRefreshOn(SUPPORT_TYPES, ticket);
  if (!canClose && !give) return null;
  const subject = ticket.subject || t("support.thisTicket");
  return (
    <div className="mt-5 flex flex-col gap-3">
      {give ? (
        <Button size="lg" icon={UserCheck} onClick={() => setGiving(true)} className="w-full">
          {give === "approve" ? t("companyComms.support.give.approve") : t("companyComms.support.give.title")}
        </Button>
      ) : null}
      {canClose ? (
        <Button variant="secondary" size="lg" icon={XCircle} onClick={() => setClosing(true)} className="w-full">
          {t("companyComms.support.close")}
        </Button>
      ) : null}
      <ConfirmDialog
        open={closing}
        title={t("companyComms.support.closeTitle", { subject })}
        message={t("companyComms.support.closeMessage")}
        confirmLabel={t("companyComms.support.close")}
        cancelLabel={t("companyComms.support.keepOpen")}
        busy={close.pending}
        onCancel={() => setClosing(false)}
        onConfirm={() =>
          close.run(
            () => closeTicket({ ticketId: ticket.id, subject }),
            () => {
              setClosing(false);
              router.refresh();
            },
          )
        }
      />
      {give ? (
        <FormDialog open={giving} title={give === "approve" ? t("companyComms.support.give.approveTitle", { subject }) : t("companyComms.support.give.titleFor", { subject })} onClose={() => setGiving(false)}>
          {giving ? <GiveForm ticket={ticket} mode={give} roles={roles} defaults={defaults} onDone={() => setGiving(false)} /> : null}
        </FormDialog>
      ) : null}
    </div>
  );
}

function GiveForm({ ticket, mode, roles, defaults, onDone }: { ticket: CompanyTicket; mode: "approve" | "assign"; roles: Option[] | null; defaults: DefaultSite | null; onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const form = useServerForm(assignTicketSchema);
  const choices = assignChoices(ticket.userType);
  const [to, setTo] = useState<AssignTo>(choices[0]);
  const [role, setRole] = useState("");
  const [people, setPeople] = useState<{ id: string; name: string }[] | null>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [loading, startLoading] = useTransition();
  useEffect(() => {
    if (!role) return;
    startLoading(async () => {
      const result = await loadTicketRoleUsers({ roleId: role });
      if (result.ok) setPeople(result.data);
      else if (result.error.kind === "signedOut") goToSignIn(locale);
      else setPeople(null);
    });
  }, [role, locale]);
  const supervisors = (defaults?.supervisors ?? []).map((entry) => ({ value: entry.id, label: entry.name }));
  const sites = (defaults?.sites ?? []).map((entry) => ({ value: entry.id, label: entry.name }));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => giveTicket({ ...values, ticketId: ticket.id, mode, userIds: chosen, subject: ticket.subject }),
        (result) => {
          toast.success(result.message ?? t("companyComms.support.give.doneShort"));
          onDone();
          router.refresh();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg-muted">{mode === "approve" ? t("companyComms.support.give.approveHelp") : t("companyComms.support.give.assignHelp")}</p>
      <RadioGroup
        name="assignTo"
        legend={t("companyComms.support.give.to")}
        value={to}
        onValueChange={(value) => setTo(value as AssignTo)}
        error={form.fieldError("assignTo")}
        options={choices.map((value) => ({ value, label: t(`companyComms.support.give.choices.${value}` as MessageKey) }))}
      />
      {to === "role" ? (
        <>
          {roles === null ? <Notice kind="error">{t("companyComms.support.give.rolesFailed")}</Notice> : null}
          {roles !== null && roles.length === 0 ? <Notice>{t("companyComms.support.give.noRoles")}</Notice> : null}
          <Select
            name="roleId"
            label={t("companyComms.support.give.role")}
            placeholder={t("companyComms.support.give.chooseRole")}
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
              <legend className="mb-2 text-label font-medium text-fg">{t("companyComms.support.give.people")}</legend>
              <p className="text-body text-fg-muted">{t("companyComms.support.give.peopleHelp")}</p>
              {loading ? <p className="text-body text-fg-muted">{t("common.loading")}</p> : null}
              {people === null ? <Notice kind="error">{t("companyComms.support.give.peopleFailed")}</Notice> : null}
              {people !== null && !loading && people.length === 0 ? <p className="text-body text-fg-muted">{t("companyComms.support.give.noPeople")}</p> : null}
              {(people ?? []).map((person) => (
                <Checkbox
                  key={person.id}
                  label={<bdi>{person.name}</bdi>}
                  checked={chosen.includes(person.id)}
                  onChange={(event) => setChosen((current) => (event.target.checked ? [...current, person.id] : current.filter((id) => id !== person.id)))}
                />
              ))}
            </fieldset>
          ) : null}
        </>
      ) : (
        <input type="hidden" name="roleId" value="" />
      )}
      {to === "supervisor" ? (
        supervisors.length > 0 ? (
          <Select name="supervisor" label={t("companyComms.support.give.supervisor")} placeholder={t("companyComms.support.give.choosePerson")} options={supervisors} error={form.fieldError("supervisor")} />
        ) : (
          <>
            <Notice kind="error">{t("companyComms.support.give.noSupervisors")}</Notice>
            <input type="hidden" name="supervisor" value="" />
          </>
        )
      ) : (
        <input type="hidden" name="supervisor" value="" />
      )}
      {to === "site" ? (
        sites.length > 1 || mode === "assign" ? (
          <Select
            name="site"
            label={t("companyComms.support.give.site")}
            placeholder={t("companyComms.support.give.chooseSite")}
            options={sites}
            defaultValue={defaults?.site?.id ?? ""}
            error={form.fieldError("site")}
          />
        ) : (
          <>
            <p className="text-body text-fg">{defaults?.site ? t("companyComms.support.give.siteDefault", { name: defaults.site.name }) : t("companyComms.support.give.siteOwn")}</p>
            <input type="hidden" name="site" value={defaults?.site?.id ?? ""} />
          </>
        )
      ) : (
        <input type="hidden" name="site" value="" />
      )}
      <TextArea name="notes" label={t("companyComms.support.give.notes")} optional maxLength={NOTES_MAX} error={form.fieldError("notes")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("companyComms.common.cancel")} save={mode === "approve" ? t("companyComms.support.give.approveSave") : t("companyComms.support.give.save")} busy={form.pending} />
    </form>
  );
}
