"use client";

import { Check, Eye, FileSearch, UserX, X } from "lucide-react";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { TypedConfirmDialog } from "@/components/companies/typed-confirm-dialog";
import { DateRange, Picture, SiteFilter, Status } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type DataColumn, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { goToSignIn } from "@/lib/use-server-form";
import type { ActionError } from "@/lib/action-result";
import {
  canDecideDelete,
  canDecideProfile,
  DELETE_COMPANY_STATUSES,
  DELETE_REASON_MAX,
  DELETE_REASON_MIN,
  DELETE_SITE_STATUSES,
  deleteRefuseSchema,
  deleteStatusLabel,
  hasSiteFilter,
  hasSiteStep,
  PROFILE_COMPANY_STATUSES,
  PROFILE_REASON_MAX,
  PROFILE_REASON_MIN,
  PROFILE_SITE_STATUSES,
  profileFieldKey,
  profileRefuseSchema,
  profileStatusLabel,
  REQUESTER_TYPE,
  type DeleteFilters,
  type DeleteRequest,
  type ProfileChange,
  type ProfileFilters,
  type ProfileRequest,
  type Requester,
} from "@/lib/setup/requests";
import { formatDay } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { decideDeleteRequest, decideProfileRequest } from "@/server/actions/setup-requests";

import { ReasonDialog } from "./parts";

/** A status with who set it and the reason given, under it. */
function StepStatus({ label, by, reason }: { label: ReturnType<typeof deleteStatusLabel>; by?: string; reason?: string }) {
  const { t } = useI18n();
  return (
    <span className="flex min-w-32 flex-col items-start gap-1">
      <Status label={label} />
      {by ? <bdi className="text-label text-fg-muted">{t("setup.requests.by", { name: by })}</bdi> : null}
      {reason ? <span className="max-w-64 text-label break-words text-fg-muted">{t("setup.requests.reasonGiven", { reason: `\u2068${reason}\u2069` })}</span> : null}
    </span>
  );
}

/* ---------------------------------------------------------------------------------------------- */
/* Profile change requests                                                                        */
/* ---------------------------------------------------------------------------------------------- */

const short = (text: string, max = 40) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** One value of a change, as people read it (dates in the company's zone, genders in words). */
function ChangeValue({ change, value, zone, full }: { change: ProfileChange; value: string; zone: string; full?: boolean }) {
  const { t, intlLocale } = useI18n();
  if (!value) return <span className="text-fg-muted">{t("setup.profileRequests.emptyValue")}</span>;
  if (change.kind === "photo") return full ? <Picture src={value} label={t("setup.profileRequests.fields.profileImage")} /> : <span>{t("setup.profileRequests.newPhoto")}</span>;
  if (change.kind === "date") return <span className="whitespace-nowrap">{formatDay(value, intlLocale, zone)}</span>;
  if (change.kind === "gender") {
    const gender = value.toLowerCase();
    return <span>{gender === "male" || gender === "female" ? t(`setup.profileRequests.genders.${gender}`) : gender === "other" ? t("setup.profileRequests.genders.another") : value}</span>;
  }
  const text = full ? value : short(value);
  return change.ltr ? <bdi dir="ltr">{text}</bdi> : <bdi>{text}</bdi>;
}

/** "Mobile: 9650… → 9651…", the first three changes, then "and 2 more". */
function ChangeSummary({ row, zone }: { row: ProfileRequest; zone: string }) {
  const { t } = useI18n();
  if (row.changes.length === 0) return <span className="text-fg-muted">{t("setup.profileRequests.noChanges")}</span>;
  const shown = row.changes.slice(0, 3);
  return (
    <ul className="flex min-w-56 flex-col gap-1">
      {shown.map((change) => (
        <li key={change.field} className="text-label">
          <span className="font-semibold">{t(profileFieldKey(change.field))}: </span>
          {change.kind === "photo" ? (
            <span>{t("setup.profileRequests.newPhoto")}</span>
          ) : (
            <>
              <ChangeValue change={change} value={change.before} zone={zone} /> <span aria-hidden="true">{t("setup.requests.arrow")}</span>
              <span className="sr-only">{t("setup.profileRequests.askedFor")}</span> <ChangeValue change={change} value={change.after} zone={zone} />
            </>
          )}
        </li>
      ))}
      {row.changes.length > 3 ? <li className="text-label text-fg-muted">{t("setup.profileRequests.more", { count: row.changes.length - 3 })}</li> : null}
    </ul>
  );
}

export function ProfileRequestsView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  zone,
  canDecide,
}: {
  rows: ProfileRequest[];
  total: number;
  totalPages: number;
  filters: ProfileFilters;
  sites: Option[] | null;
  zone: string;
  canDecide: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    search: filters.search,
    siteStatus: filters.siteStatus,
    companyStatus: filters.companyStatus,
    site: filters.site,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.siteStatus || filters.companyStatus || filters.site || filters.from || filters.to);
  const clear = () => list.go({ search: "", siteStatus: "", companyStatus: "", site: "", from: "", to: "" });
  const [open, setOpen] = useState<ProfileRequest | null>(null);
  const decidable = (row: ProfileRequest) => canDecide && canDecideProfile(row);
  const actions: [RowAction<ProfileRequest>] = [
    {
      label: t("setup.requests.review"),
      icon: FileSearch,
      accessibleLabel: (row) => t("setup.profileRequests.reviewLabel", { name: row.person.name }),
      hidden: (row) => !decidable(row),
      onClick: setOpen,
    },
  ];
  const viewAction: RowAction<ProfileRequest> = {
    label: t("setup.requests.view"),
    icon: Eye,
    variant: "ghost",
    accessibleLabel: (row) => t("setup.profileRequests.viewLabel", { name: row.person.name }),
    hidden: (row) => decidable(row),
    onClick: setOpen,
  };
  const columns: DataColumn<ProfileRequest>[] = [
    {
      key: "person",
      header: t("time.common.employee"),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-40 flex-col">
          <bdi>{row.person.name}</bdi>
          <bdi className="text-label font-normal text-fg-muted">{row.site?.name || t("time.common.notSet")}</bdi>
        </span>
      ),
    },
    { key: "changes", header: t("setup.profileRequests.changes"), cell: (row) => <ChangeSummary row={row} zone={zone} /> },
    { key: "asked", header: t("setup.requests.askedOn"), nowrap: true, cell: (row) => formatDay(row.createdAt, intlLocale, zone) },
    { key: "site", header: t("setup.requests.siteStep"), cell: (row) => <StepStatus label={profileStatusLabel(row.siteStatus)} by={row.siteBy} /> },
    {
      key: "company",
      header: t("setup.requests.yourDecision"),
      cell: (row) => <StepStatus label={profileStatusLabel(row.companyStatus)} by={row.companyBy} reason={row.reason} />,
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("setup.pages.profileRequests")} description={t("setup.profileRequests.intro")} />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <DebouncedSearch label={t("setup.requests.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("setup.requests.companyStatus")}
          value={list.shown.companyStatus}
          onChange={(event) => list.go({ companyStatus: event.target.value as ProfileFilters["companyStatus"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...PROFILE_COMPANY_STATUSES.map((status) => ({ value: status, label: t(`setup.requests.status.${status === "rejected" ? "refused" : status}`) }))]}
        />
        <Select
          label={t("setup.requests.siteStep")}
          help={t("setup.requests.siteStepHelp")}
          value={list.shown.siteStatus}
          onChange={(event) => list.go({ siteStatus: event.target.value as ProfileFilters["siteStatus"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...PROFILE_SITE_STATUSES.map((status) => ({ value: status, label: t(`setup.requests.status.${status}`) }))]}
        />
        <SiteFilter sites={sites} value={list.shown.site} onChange={(site) => list.go({ site })} />
        <DateRange from={list.shown.from} to={list.shown.to} fromLabel={t("setup.requests.askedFrom")} toLabel={t("setup.requests.askedTo")} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("setup.profileRequests.filtered") : t("setup.profileRequests.empty")}
        </EmptyState>
      ) : (
        <DataList rows={rows} rowKey={(row) => row.id} caption={t("setup.pages.profileRequests")} actions={[actions[0], viewAction]} columns={columns} />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      <ProfileReview row={open} zone={zone} canDecide={open ? decidable(open) : false} onClose={() => setOpen(null)} />
    </div>
  );
}

/** Every change, now and asked for, with Approve and Refuse when the company may decide. */
function ProfileReview({ row, zone, canDecide, onClose }: { row: ProfileRequest | null; zone: string; canDecide: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [refusing, setRefusing] = useState<ProfileRequest | null>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const close = () => {
    setProblem(null);
    onClose();
  };
  const approve = (request: ProfileRequest) =>
    startBusy(async () => {
      setProblem(null);
      const result = await decideProfileRequest({ id: request.id, decision: "approve" });
      if (!result.ok) {
        if (result.error.kind === "signedOut") return goToSignIn(locale);
        return setProblem(result.error);
      }
      toast.success(result.message ?? t("setup.profileRequests.approved"));
      close();
    });
  return (
    <>
      <FormDialog open={row !== null} title={row ? t("setup.profileRequests.reviewTitle", { name: row.person.name }) : ""} onClose={close}>
        {row ? (
          <div className="flex flex-col gap-5">
            {row.changes.length === 0 ? (
              <p className="text-body text-fg-muted">{t("setup.profileRequests.noChanges")}</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {row.changes.map((change) => (
                  <li key={change.field} className="flex flex-col gap-2 rounded-control border border-outline p-4">
                    <span className="text-body font-semibold text-fg">{t(profileFieldKey(change.field))}</span>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body">
                      <dt className="text-fg-muted">{t("setup.profileRequests.now")}</dt>
                      <dd className="min-w-0 break-words">
                        <ChangeValue change={change} value={change.before} zone={zone} full />
                      </dd>
                      <dt className="text-fg-muted">{t("setup.profileRequests.askedFor")}</dt>
                      <dd className="min-w-0 font-semibold break-words">
                        <ChangeValue change={change} value={change.after} zone={zone} full />
                      </dd>
                    </dl>
                  </li>
                ))}
              </ul>
            )}
            {canDecide ? <p className="text-body text-fg">{t("setup.profileRequests.approveHelp", { name: row.person.name })}</p> : null}
            <FormProblem problem={problem} />
            <ButtonRow>
              <Button variant="secondary" size="lg" onClick={close}>
                {t("common.close")}
              </Button>
              {canDecide ? (
                <>
                  <Button
                    variant="danger"
                    size="lg"
                    icon={X}
                    onClick={() => {
                      setRefusing(row);
                      close();
                    }}
                  >
                    {t("setup.requests.refuse")}
                  </Button>
                  <Button size="lg" icon={Check} busy={busy} onClick={() => approve(row)}>
                    {t("setup.requests.approve")}
                  </Button>
                </>
              ) : null}
            </ButtonRow>
          </div>
        ) : null}
      </FormDialog>
      <ReasonDialog
        open={refusing !== null}
        title={refusing ? t("setup.profileRequests.refuseTitle", { name: refusing.person.name }) : ""}
        intro={refusing ? t("setup.profileRequests.refuseIntro", { name: refusing.person.name }) : ""}
        field="rejectionReason"
        schema={profileRefuseSchema}
        min={PROFILE_REASON_MIN}
        max={PROFILE_REASON_MAX}
        save={t("setup.requests.refuse")}
        cancel={t("time.common.cancel")}
        onClose={() => setRefusing(null)}
        action={(reason) => decideProfileRequest({ id: refusing?.id, decision: "refuse", rejectionReason: reason })}
      />
    </>
  );
}

/* ---------------------------------------------------------------------------------------------- */
/* Account delete requests                                                                        */
/* ---------------------------------------------------------------------------------------------- */

const requesterOf = (type: number): Requester =>
  (Object.entries(REQUESTER_TYPE).find(([, value]) => value === type)?.[0] as Requester | undefined) ?? "employee";

export function DeleteRequestsView({
  rows,
  total,
  totalPages,
  filters,
  requesters,
  sites,
  zone,
  canDecide,
  viewer,
}: {
  rows: DeleteRequest[];
  total: number;
  totalPages: number;
  filters: DeleteFilters;
  requesters: readonly Requester[];
  sites: Option[] | null;
  zone: string;
  /** The role may decide; each row is checked with `decidable` too. */
  canDecide: boolean;
  viewer: { id: string; userType: number };
}) {
  const { t, intlLocale, locale } = useI18n();
  const toast = useToast();
  const list = useListUrl({
    requester: filters.requester === "employee" ? "" : filters.requester,
    search: filters.search,
    siteStatus: filters.siteStatus,
    companyStatus: filters.companyStatus,
    site: filters.site,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const requester = (list.shown.requester || "employee") as Requester;
  const filtered = Boolean(filters.search || filters.siteStatus || filters.companyStatus || filters.site || filters.from || filters.to);
  const clear = () => list.go({ search: "", siteStatus: "", companyStatus: "", site: "", from: "", to: "" });
  const [approving, setApproving] = useState<DeleteRequest | null>(null);
  const [refusing, setRefusing] = useState<DeleteRequest | null>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const decidable = (row: DeleteRequest) => canDecide && canDecideDelete(row, viewer);
  const approve = () =>
    startBusy(async () => {
      if (!approving) return;
      setProblem(null);
      const result = await decideDeleteRequest({ id: approving.id, decision: "approve" });
      if (!result.ok) {
        if (result.error.kind === "signedOut") return goToSignIn(locale);
        setApproving(null);
        return setProblem(result.error);
      }
      setApproving(null);
      toast.success(result.message ?? t("setup.deleteRequests.approved"));
    });
  const actions: [RowAction<DeleteRequest>, RowAction<DeleteRequest>] = [
    {
      label: t("setup.requests.approve"),
      icon: Check,
      variant: "secondary",
      accessibleLabel: (row) => t("setup.deleteRequests.approveLabel", { name: row.name }),
      hidden: (row) => !decidable(row),
      onClick: (row) => {
        setProblem(null);
        setApproving(row);
      },
    },
    {
      label: t("setup.requests.refuse"),
      icon: X,
      variant: "ghost",
      accessibleLabel: (row) => t("setup.deleteRequests.refuseLabel", { name: row.name }),
      hidden: (row) => !decidable(row),
      onClick: (row) => {
        setProblem(null);
        setRefusing(row);
      },
    },
  ];
  const columns: DataColumn<DeleteRequest>[] = [
    {
      key: "person",
      header: t("setup.deleteRequests.person"),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-40 flex-col">
          <bdi>{row.name}</bdi>
          <span className="text-label font-normal text-fg-muted">{t(`setup.deleteRequests.requester.${requesterOf(row.requesterType)}`)}</span>
        </span>
      ),
    },
    ...(requester === "staff" || requester === "site" ? [] : [{ key: "site", header: t("time.common.site"), cell: (row: DeleteRequest) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) }]),
    {
      key: "reason",
      header: t("setup.deleteRequests.reason"),
      cell: (row) => (row.reason ? <bdi className="block max-w-72 break-words">{row.reason}</bdi> : <span className="text-fg-muted">{t("setup.deleteRequests.noReason")}</span>),
    },
    { key: "asked", header: t("setup.requests.askedOn"), nowrap: true, cell: (row) => formatDay(row.createdAt, intlLocale, zone) },
    ...(hasSiteStep(requester)
      ? [{ key: "siteStep", header: t("setup.requests.siteStep"), cell: (row: DeleteRequest) => <StepStatus label={deleteStatusLabel(row.siteStatus)} by={row.siteBy} reason={row.siteReason} /> }]
      : []),
    {
      key: "company",
      header: t("setup.requests.yourDecision"),
      cell: (row) => <StepStatus label={deleteStatusLabel(row.companyStatus)} by={row.companyBy} reason={row.companyReason || row.adminReason} />,
    },
  ];
  const site = approving ? requesterOf(approving.requesterType) === "site" : false;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("setup.pages.deleteRequests")} description={t("setup.deleteRequests.intro")} />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <Select
          label={t("setup.deleteRequests.from")}
          value={requester}
          onChange={(event) => {
            const next = event.target.value as Requester;
            list.go({
              requester: next === "employee" ? "" : next,
              ...(hasSiteStep(next) ? {} : { siteStatus: "" }),
              ...(hasSiteFilter(next) ? {} : { site: "" }),
            });
          }}
          options={requesters.map((entry) => ({ value: entry, label: t(`setup.deleteRequests.requesters.${entry}`) }))}
        />
        <DebouncedSearch label={t("setup.requests.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("setup.requests.companyStatus")}
          value={list.shown.companyStatus}
          onChange={(event) => list.go({ companyStatus: event.target.value as DeleteFilters["companyStatus"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...DELETE_COMPANY_STATUSES.map((status) => ({ value: status, label: t(`setup.requests.status.${status === "rejected" ? "refused" : status}`) }))]}
        />
        {hasSiteStep(requester) ? (
          <Select
            label={t("setup.requests.siteStep")}
            help={t("setup.requests.siteStepHelp")}
            value={list.shown.siteStatus}
            onChange={(event) => list.go({ siteStatus: event.target.value as DeleteFilters["siteStatus"] })}
            options={[{ value: "", label: t("time.filters.all") }, ...DELETE_SITE_STATUSES.map((status) => ({ value: status, label: t(`setup.requests.status.${status}`) }))]}
          />
        ) : null}
        {hasSiteFilter(requester) ? <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} /> : null}
        <DateRange from={list.shown.from} to={list.shown.to} fromLabel={t("setup.requests.askedFrom")} toLabel={t("setup.requests.askedTo")} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      <FormProblem problem={problem} />
      {rows.length === 0 ? (
        <EmptyState
          icon={UserX}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("setup.deleteRequests.filtered") : t("setup.deleteRequests.empty", { who: t(`setup.deleteRequests.requesters.${requester}`) })}
        </EmptyState>
      ) : (
        <DataList rows={rows} rowKey={(row) => row.id} caption={t("setup.pages.deleteRequests")} actions={actions} columns={columns} />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {site ? (
        <TypedConfirmDialog
          open={approving !== null}
          title={approving ? t("setup.deleteRequests.approveTitle", { name: approving.name }) : ""}
          message={approving ? t("setup.deleteRequests.approveSiteMessage", { name: approving.name }) : ""}
          name={approving?.name ?? ""}
          typeLabel={t("setup.deleteRequests.typeSite")}
          mismatch={t("setup.deleteRequests.typeMismatch")}
          confirmLabel={t("setup.deleteRequests.approveConfirm")}
          cancelLabel={t("setup.deleteRequests.keep")}
          busy={busy}
          onConfirm={approve}
          onCancel={() => setApproving(null)}
        />
      ) : (
        <ConfirmDialog
          open={approving !== null}
          title={approving ? t("setup.deleteRequests.approveTitle", { name: approving.name }) : ""}
          message={approving ? t("setup.deleteRequests.approveMessage", { name: approving.name }) : ""}
          confirmLabel={t("setup.deleteRequests.approveConfirm")}
          cancelLabel={t("setup.deleteRequests.keep")}
          busy={busy}
          onConfirm={approve}
          onCancel={() => setApproving(null)}
        />
      )}
      <ReasonDialog
        open={refusing !== null}
        title={refusing ? t("setup.deleteRequests.refuseTitle", { name: refusing.name }) : ""}
        intro={refusing ? t("setup.deleteRequests.refuseIntro", { name: refusing.name }) : ""}
        field="rejectReason"
        schema={deleteRefuseSchema}
        min={DELETE_REASON_MIN}
        max={DELETE_REASON_MAX}
        save={t("setup.requests.refuse")}
        cancel={t("time.common.cancel")}
        onClose={() => setRefusing(null)}
        action={(reason) => decideDeleteRequest({ id: refusing?.id, decision: "refuse", rejectReason: reason })}
      />
    </div>
  );
}

