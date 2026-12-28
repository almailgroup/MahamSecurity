"use client";

import { Repeat, UserCheck, UsersRound, XCircle } from "lucide-react";
import { useEffect, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, FieldError, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/lib/action-result";
import { PEER_STATUSES, type PeerFilters } from "@/lib/time/filters";
import { formatDayTime } from "@/lib/time/format";
import { peerLabel, peerReasonKey } from "@/lib/time/labels";
import { peerClosable, peerReassignable, type Option, type PeerCheck } from "@/lib/time/model";
import { PEER_COLLEAGUES_MAX, PEER_DEADLINE_MAX, PEER_DEADLINE_MIN, PEER_NOTE_MAX, peerAssignSchema, peerCloseSchema } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { assignPeerCheck, closePeerCheck, loadPeerColleagues, loadPeerGuards, loadPeerSites } from "@/server/actions/time-requests";

import { DateRange, DialogButtons, Picture, PlaceLink, SiteFilter, Status } from "./parts";

export type PeerCan = { assign: boolean; reassign: boolean; close: boolean; photo: boolean };

/** Peer checks (GET /peer-verifications): colleagues confirm with a photo that an employee is at the site. */
export function PeerChecksView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  zone,
  can,
}: {
  rows: PeerCheck[];
  total: number;
  totalPages: number;
  filters: PeerFilters;
  sites: Option[] | null;
  zone: string;
  can: PeerCan;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({ search: filters.search, site: filters.site, status: filters.status, from: filters.from, to: filters.to, limit: filters.limit, page: filters.page });
  const [open, setOpen] = useState<PeerCheck | null>(null);
  const [assigning, setAssigning] = useState(false);
  const filtered = Boolean(filters.search || filters.site || filters.status || filters.from || filters.to);
  const clear = () => list.go({ search: "", site: "", status: "", from: "", to: "" });
  const actions: [RowAction<PeerCheck>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("time.peer.openLabel", { name: row.guard.name }), onClick: (row) => setOpen(row) },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("time.pages.peerChecks")}
        description={t("time.peer.intro")}
        action={
          can.assign ? (
            <Button icon={UserCheck} onClick={() => setAssigning(true)}>
              {t("time.peer.assign")}
            </Button>
          ) : null
        }
      />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <DebouncedSearch label={t("time.peer.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />
        <Select
          label={t("time.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as PeerFilters["status"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...PEER_STATUSES.map((status) => ({ value: status, label: t(`time.peer.status.${status}`) }))]}
        />
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : can.assign ? (
              <Button icon={UserCheck} onClick={() => setAssigning(true)}>
                {t("time.peer.assign")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.peer.filtered") : t("time.peer.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("time.pages.peerChecks")}
          actions={actions}
          columns={[
            { key: "guard", header: t("time.common.employee"), primary: true, cell: (row) => <bdi>{row.guard.name}</bdi> },
            { key: "colleague", header: t("time.peer.colleague"), cell: (row) => <Colleagues row={row} /> },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
            { key: "deadline", header: t("time.peer.deadline"), cell: (row) => formatDayTime(row.deadlineAt, intlLocale, zone) },
            {
              key: "status",
              header: t("time.filters.status"),
              cell: (row) => {
                const reason = peerReasonKey(row.failureReason);
                return (
                  <span className="flex flex-col gap-1">
                    <Status label={peerLabel(row.status)} />
                    {reason ? <span className="text-caption text-fg-muted">{t(reason)}</span> : null}
                  </span>
                );
              },
            },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {open ? <PeerDetails row={open} zone={zone} can={can} onClose={() => setOpen(null)} /> : null}
      {assigning ? (
        <FormDialog open title={t("time.peer.assignTitle")} onClose={() => setAssigning(false)}>
          <AssignForm check={null} onDone={() => setAssigning(false)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function Colleagues({ row }: { row: PeerCheck }) {
  const { t } = useI18n();
  if (row.colleague) return <bdi>{row.colleague.name}</bdi>;
  if (row.assigned.length === 0) return <>{t("time.common.notSet")}</>;
  return (
    <span className="flex flex-col">
      {row.assigned.map((entry) => (
        <bdi key={entry.id}>{entry.name}</bdi>
      ))}
    </span>
  );
}

function PeerDetails({ row, zone, can, onClose }: { row: PeerCheck; zone: string; can: PeerCan; onClose: () => void }) {
  const { t, intlLocale } = useI18n();
  const [mode, setMode] = useState<"view" | "close" | "reassign">("view");
  const reason = peerReasonKey(row.failureReason);
  const close = can.close && peerClosable(row);
  const reassign = can.reassign && peerReassignable(row);
  const byCompany = row.assignedBy?.userType === 3 || row.assignedBy?.userType === 4;
  return (
    <FormDialog
      open
      title={mode === "close" ? t("time.peer.closeTitle", { name: row.guard.name }) : mode === "reassign" ? t("time.peer.reassignTitle", { name: row.guard.name }) : row.guard.name}
      onClose={onClose}
    >
      {mode === "close" ? (
        <CloseForm id={row.id} onDone={onClose} onCancel={() => setMode("view")} />
      ) : mode === "reassign" ? (
        <AssignForm check={row} onDone={onClose} onCancel={() => setMode("view")} />
      ) : (
        <div className="flex flex-col gap-6">
          <DetailList
            empty={t("time.common.notSet")}
            items={[
              { label: t("time.common.site"), value: row.site?.name ?? "" },
              { label: t("time.common.shift"), value: row.shift?.name ?? "" },
              { label: t("time.peer.colleague"), value: <Colleagues row={row} /> },
              { label: t("time.peer.assignedBy"), value: row.assignedBy?.name ?? "" },
              { label: t("time.peer.asked"), value: formatDayTime(row.createdAt, intlLocale, zone) },
              { label: t("time.peer.deadline"), value: formatDayTime(row.deadlineAt, intlLocale, zone) },
              { label: t("time.filters.status"), value: <Status label={peerLabel(row.status)} /> },
              { label: t("time.peer.why"), value: reason ? t(reason) : "" },
              { label: t("time.peer.capturedAt"), value: formatDayTime(row.capturedAt, intlLocale, zone) },
              { label: t("time.peer.note"), value: row.note },
              { label: t("time.peer.reviewNote"), value: row.reviewNote },
            ]}
          />
          {can.photo ? <Picture src={row.photo} label={t("time.peer.photo")} /> : row.photo ? <p className="text-body text-fg-muted">{t("time.peer.photoHidden")}</p> : null}
          {row.place ? <PlaceLink place={row.place} /> : null}
          {(row.status === 0 || row.status === 2) && can.close && !byCompany ? <p className="text-body text-fg-muted">{t("time.peer.otherSide")}</p> : null}
          {close || reassign ? (
            <ButtonRow>
              {close ? (
                <Button variant="danger" icon={XCircle} onClick={() => setMode("close")}>
                  {t("time.peer.close")}
                </Button>
              ) : null}
              {reassign ? (
                <Button icon={Repeat} onClick={() => setMode("reassign")}>
                  {t("time.peer.reassign")}
                </Button>
              ) : null}
            </ButtonRow>
          ) : null}
        </div>
      )}
    </FormDialog>
  );
}

function CloseForm({ id, onDone, onCancel }: { id: string; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(peerCloseSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => closePeerCheck({ ...values, id }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{t("time.peer.closeIntro")}</p>
      <TextArea name="reviewNote" label={t("time.peer.reviewNote")} optional help={t("time.peer.noteHelp", { max: PEER_NOTE_MAX })} maxLength={PEER_NOTE_MAX} error={form.fieldError("reviewNote")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onCancel} cancel={t("time.common.keepOpen")} save={t("time.peer.close")} busy={form.pending} danger />
    </form>
  );
}

/** New check (site, employee at work there, colleagues, deadline) or "Assign again" (new colleagues and deadline). */
function AssignForm({ check, onDone, onCancel }: { check: PeerCheck | null; onDone: () => void; onCancel?: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(peerAssignSchema(Boolean(check)));
  const [sites, setSites] = useState<Option[] | null>(null);
  const [site, setSite] = useState(check?.site?.id ?? "");
  const [guards, setGuards] = useState<Option[] | null>(null);
  const [guard, setGuard] = useState(check?.guard.id ?? "");
  const [colleagues, setColleagues] = useState<Option[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [loading, startLoading] = useTransition();
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (check) return;
    startLoading(async () => {
      const result = await loadPeerSites();
      if (result.ok) setSites(result.data);
      else setProblem(errorText(result.error, t));
    });
  }, [check, t]);
  useEffect(() => {
    if (check || !site) return;
    startLoading(async () => {
      const result = await loadPeerGuards({ siteId: site });
      if (result.ok) setGuards(result.data);
      else setProblem(errorText(result.error, t));
    });
  }, [check, site, t]);
  useEffect(() => {
    if (!guard) return;
    startLoading(async () => {
      const result = await loadPeerColleagues({ guardId: guard, siteId: site, peerVerificationId: check?.id ?? "" });
      if (result.ok) setColleagues(result.data);
      else setProblem(errorText(result.error, t));
    });
  }, [guard, site, check, t]);

  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => assignPeerCheck({ ...values, id: check?.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{check ? t("time.peer.reassignIntro") : t("time.peer.assignIntro")}</p>
      {problem ? <Notice kind="error">{problem}</Notice> : null}
      {check ? (
        <>
          <input type="hidden" name="siteId" value={site} />
          <input type="hidden" name="guardId" value={guard} />
        </>
      ) : (
        <>
          <Select
            name="siteId"
            label={t("time.common.site")}
            placeholder={sites === null ? t("common.loading") : t("time.common.chooseSite")}
            options={sites ?? []}
            value={site}
            onChange={(event) => {
              setSite(event.target.value);
              setGuard("");
              setGuards(null);
              setColleagues(null);
              setChosen([]);
            }}
            error={form.fieldError("siteId")}
          />
          <Select
            name="guardId"
            label={t("time.common.employee")}
            placeholder={site ? t("time.scheduling.chooseEmployee") : t("time.scheduling.siteFirst")}
            help={site && guards && guards.length === 0 ? t("time.peer.noneAtWork") : t("time.peer.atWorkHelp")}
            options={guards ?? []}
            value={guard}
            onChange={(event) => {
              setGuard(event.target.value);
              setColleagues(null);
              setChosen([]);
            }}
            error={form.fieldError("guardId")}
          />
        </>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-body font-semibold text-fg">{t("time.peer.colleagues")}</legend>
        <input type="hidden" name="colleagueIds" value={chosen.join(",")} />
        <p className="text-caption text-fg-muted">{t("time.peer.colleaguesHelp", { max: PEER_COLLEAGUES_MAX })}</p>
        {!guard ? (
          <p className="text-body text-fg-muted">{t("time.peer.employeeFirst")}</p>
        ) : loading && colleagues === null ? (
          <p className="text-body text-fg-muted">{t("common.loading")}</p>
        ) : colleagues && colleagues.length === 0 ? (
          <p className="text-body text-fg-muted">{t("time.peer.noColleagues")}</p>
        ) : (
          <div className="grid max-h-64 gap-1 overflow-y-auto rounded-card border border-outline p-3">
            {(colleagues ?? []).map((entry) => (
              <Checkbox
                key={entry.value}
                label={entry.label}
                checked={chosen.includes(entry.value)}
                onChange={(event) => setChosen((current) => (event.target.checked ? [...current, entry.value] : current.filter((id) => id !== entry.value)))}
              />
            ))}
          </div>
        )}
        <FieldError>{form.fieldError("colleagueIds")}</FieldError>
      </fieldset>
      <TextField
        name="deadlineMinutes"
        label={t("time.peer.deadlineMinutes")}
        help={t("time.peer.deadlineHelp", { min: PEER_DEADLINE_MIN, max: PEER_DEADLINE_MAX })}
        inputMode="numeric"
        dir="ltr"
        defaultValue="30"
        error={form.fieldError("deadlineMinutes")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onCancel ?? onDone} cancel={onCancel ? t("time.common.back") : t("time.common.cancel")} save={check ? t("time.peer.reassign") : t("time.peer.assignSave")} busy={form.pending} />
    </form>
  );
}
