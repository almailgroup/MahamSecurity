"use client";

import { Check, Inbox, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { LocalDateTime } from "@/components/team/local-date-time";
import { useTeamAction } from "@/components/team/use-team-action";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { DateField, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { CountBadge, StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { cn } from "@/lib/cn";
import {
  accountStillExists,
  canDecide,
  namesMatch,
  REJECT_REASON_MAX,
  rejectSchema,
  RequestStatus,
  statusFilters,
  type DeleteRequestRow,
  type StatusFilter,
  type Who,
} from "@/lib/team/delete-requests";
import { pageCount, type PageMeta } from "@/lib/team/list-params";
import { goToSignIn } from "@/lib/use-server-form";
import { decideDeleteRequest, loadCompanyImpact, type CompanyImpact } from "@/server/actions/delete-requests";

export type RequestFilters = {
  who: Who;
  status: StatusFilter;
  search: string;
  start: string;
  end: string;
  page: number;
  limit: number;
};

const statusWords: Record<number, { key: MessageKey; tone: StatusTone }> = {
  [RequestStatus.PENDING]: { key: "deleteRequests.status.waiting", tone: "pending" },
  [RequestStatus.APPROVED]: { key: "deleteRequests.status.approved", tone: "success" },
  [RequestStatus.REJECTED]: { key: "deleteRequests.status.rejected", tone: "danger" },
  [RequestStatus.ESCALATED]: { key: "deleteRequests.status.escalated", tone: "info" },
};

const filterWords: Record<StatusFilter, MessageKey> = {
  waiting: "deleteRequests.filters.waiting",
  approved: "deleteRequests.filters.approved",
  rejected: "deleteRequests.filters.rejected",
  all: "deleteRequests.filters.all",
};

type Asking =
  | { kind: "approveCompany"; row: DeleteRequestRow }
  | { kind: "approveSubAdmin"; row: DeleteRequestRow }
  | { kind: "reject"; row: DeleteRequestRow };

export function RequestList({
  rows,
  meta,
  filters,
  viewer,
  tabs,
  accountHref,
}: {
  rows: DeleteRequestRow[];
  meta: PageMeta;
  filters: RequestFilters;
  viewer: { id: string; isOwner: boolean };
  /** The two lists (only Companies for a sub admin) with the number waiting in each. */
  tabs: { who: Who; href: string; waiting: number }[];
  /** Where the account behind a request opens (null: the person may not open it). */
  accountHref: string | null;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const list = useListUrl({
    who: filters.who,
    status: filters.status === "waiting" ? "" : filters.status,
    search: filters.search,
    start: filters.start,
    end: filters.end,
    limit: filters.limit,
    page: filters.page,
  });
  const action = useTeamAction();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [typed, setTyped] = useState("");
  const [typedError, setTypedError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [impact, setImpact] = useState<CompanyImpact | null>(null);
  const [counting, startCounting] = useTransition();
  const typedRef = useRef<HTMLInputElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const filtered = Boolean(filters.search || filters.start || filters.end || filters.status !== "waiting");

  // Someone else decided, or a new request came in: read the list and the counts again.
  useRealtimeEvent("notification", () => router.refresh());

  const close = () => {
    setAsking(null);
    setTyped("");
    setTypedError(null);
    setReason("");
    setReasonError(null);
    setImpact(null);
  };

  const open = (next: Asking) => {
    close();
    setAsking(next);
    if (next.kind === "approveCompany") {
      startCounting(async () => {
        const result = await loadCompanyImpact({ companyId: next.row.userId });
        if (result.ok) setImpact(result.data);
        else if (result.error.kind === "signedOut") goToSignIn(locale);
        else setImpact({ employees: null, sites: null });
      });
    }
  };

  const decide = (row: DeleteRequestRow, decision: "approve" | "reject", rejectReason = "") =>
    action.run(
      row.id,
      () =>
        decideDeleteRequest({
          requestId: row.id,
          userId: row.userId,
          decision,
          reason: rejectReason,
          who: filters.who,
          name: row.name,
        }),
      close,
      // Already decided by someone else, or gone: show the list as it is now.
      () => {
        close();
        router.refresh();
      },
    );

  const confirmApproveCompany = (row: DeleteRequestRow) => {
    if (!namesMatch(typed, row.name)) {
      setTypedError(t("deleteRequests.approveCompany.mismatch", { name: row.name }));
      typedRef.current?.focus();
      return;
    }
    decide(row, "approve");
  };

  const confirmReject = (row: DeleteRequestRow) => {
    const checked = rejectSchema.safeParse({ reason });
    if (!checked.success) {
      setReasonError(t(checked.error.issues[0]!.message as MessageKey));
      reasonRef.current?.focus();
      return;
    }
    decide(row, "reject", checked.data.reason);
  };

  const decidable = (row: DeleteRequestRow) => canDecide(row, viewer);
  const actions: [RowAction<DeleteRequestRow>, RowAction<DeleteRequestRow>] = [
    {
      label: t("deleteRequests.approve"),
      icon: Check,
      variant: "secondary",
      accessibleLabel: (row) => `${t("deleteRequests.approve")}: ${row.name}`,
      hidden: (row) => !decidable(row),
      onClick: (row) => open({ kind: row.requester === 2 ? "approveSubAdmin" : "approveCompany", row }),
    },
    {
      label: t("deleteRequests.reject"),
      icon: X,
      variant: "secondary",
      accessibleLabel: (row) => `${t("deleteRequests.reject")}: ${row.name}`,
      hidden: (row) => !decidable(row),
      onClick: (row) => open({ kind: "reject", row }),
    },
  ];

  const row = asking?.row;
  const busy = action.busy !== null;

  return (
    <div className="flex flex-col gap-6">
      {tabs.length > 1 ? (
        <nav aria-label={t("deleteRequests.whoLabel")} className="flex flex-wrap gap-3">
          {tabs.map((tab) => {
            const current = tab.who === filters.who;
            return (
              <Link
                key={tab.who}
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-control-md items-center gap-2 rounded-pill border-2 px-5 py-1.5 text-label font-semibold transition-colors",
                  current ? "border-selected bg-selected text-on-selected" : "border-outline-strong bg-surface text-fg hover:bg-surface-muted",
                )}
              >
                {tab.who === "company" ? t("deleteRequests.company") : t("deleteRequests.subAdmin")}
                <CountBadge count={tab.waiting} />
                {tab.waiting > 0 ? <span className="sr-only">{t("deleteRequests.tabWaiting", { count: tab.waiting })}</span> : null}
              </Link>
            );
          })}
        </nav>
      ) : null}

      <FilterBar
        label={t("deleteRequests.filters.label")}
        active={filtered}
        onClear={() => list.go({ status: "", search: "", start: "", end: "" })}
        summary={t("deleteRequests.results", { count: meta.total })}
      >
        <Select
          label={t("deleteRequests.filters.show")}
          value={filters.status}
          onChange={(event) => list.go({ status: event.target.value === "waiting" ? "" : event.target.value })}
          options={statusFilters.map((value) => ({ value, label: t(filterWords[value]) }))}
        />
        <DebouncedSearch
          label={t("deleteRequests.filters.search")}
          placeholder={t("deleteRequests.filters.searchPlaceholder")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <DateField
          label={t("deleteRequests.filters.from")}
          value={filters.start}
          max={filters.end || undefined}
          onChange={(event) => list.go({ start: event.target.value })}
        />
        <DateField
          label={t("deleteRequests.filters.to")}
          value={filters.end}
          min={filters.start || undefined}
          onChange={(event) => list.go({ end: event.target.value })}
        />
        <PageSizeSelect label={t("deleteRequests.filters.pageSize")} value={filters.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState icon={Inbox}>
          {filtered ? t("deleteRequests.empty.filtered") : filters.status === "waiting" ? t("deleteRequests.empty.waiting") : t("deleteRequests.empty.none")}
        </EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t("deleteRequests.caption")}
            rows={rows}
            rowKey={(entry) => entry.id}
            columns={[
              {
                key: "name",
                header: t("deleteRequests.columns.name"),
                primary: true,
                cell: (entry) => (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {accountHref && entry.userId && accountStillExists(entry) && entry.userId !== viewer.id ? (
                      <Link
                        href={`${accountHref}/${entry.userId}`}
                        className="underline decoration-2 underline-offset-4 hover:no-underline"
                      >
                        <bdi>{entry.name}</bdi>
                      </Link>
                    ) : (
                      <bdi>{entry.name}</bdi>
                    )}
                    {entry.userId === viewer.id ? <StatusBadge tone="info">{t("deleteRequests.ownRequest")}</StatusBadge> : null}
                  </span>
                ),
              },
              {
                key: "asked",
                header: t("deleteRequests.columns.asked"),
                nowrap: true,
                cell: (entry) => <LocalDateTime value={entry.createdAt} />,
              },
              {
                key: "reason",
                header: t("deleteRequests.columns.reason"),
                cell: (entry) =>
                  entry.reason ? (
                    <span dir="auto" className="block max-w-sm break-words">
                      {entry.reason}
                    </span>
                  ) : (
                    <span className="text-fg-muted">{t("deleteRequests.noReason")}</span>
                  ),
              },
              {
                key: "decision",
                header: t("deleteRequests.columns.decision"),
                cell: (entry) => {
                  const words = statusWords[entry.adminStatus ?? RequestStatus.PENDING] ?? statusWords[RequestStatus.PENDING]!;
                  return (
                    <span className="flex flex-col items-start gap-1">
                      <StatusBadge tone={words.tone}>{t(words.key)}</StatusBadge>
                      {entry.decidedBy && entry.adminStatus !== RequestStatus.PENDING ? (
                        <span className="text-caption text-fg-muted">{t("deleteRequests.decidedBy", { name: entry.decidedBy })}</span>
                      ) : null}
                      {entry.rejectReason && entry.adminStatus === RequestStatus.REJECTED ? (
                        <span className="block max-w-sm break-words text-caption text-fg">
                          {t("deleteRequests.rejectReason", { reason: entry.rejectReason })}
                        </span>
                      ) : null}
                    </span>
                  );
                },
              },
            ]}
            actions={rows.some(decidable) ? actions : []}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />

      <ConfirmDialog
        open={asking?.kind === "approveCompany"}
        title={t("deleteRequests.approveCompany.title", { name: row?.name ?? "" })}
        message={
          <div className="flex flex-col gap-4">
            <p>{t("deleteRequests.approveCompany.lead")}</p>
            <ul className="flex list-disc flex-col gap-1 ps-6">
              <li>{t("deleteRequests.approveCompany.company", { name: row?.name ?? "" })}</li>
              {counting || !impact ? (
                <li className="text-fg-muted">{t("deleteRequests.approveCompany.checking")}</li>
              ) : (
                <>
                  {impact.employees !== null ? <li>{t("deleteRequests.approveCompany.employees", { count: impact.employees })}</li> : null}
                  {impact.sites !== null ? <li>{t("deleteRequests.approveCompany.sites", { count: impact.sites })}</li> : null}
                </>
              )}
              <li>{t("deleteRequests.approveCompany.everyone")}</li>
            </ul>
            <p className="font-semibold">{t("deleteRequests.approveCompany.signedOut")}</p>
            <TextField
              ref={typedRef}
              label={t("deleteRequests.approveCompany.type", { name: row?.name ?? "" })}
              value={typed}
              error={typedError ?? undefined}
              autoComplete="off"
              onChange={(event) => {
                setTyped(event.target.value);
                setTypedError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && row) {
                  event.preventDefault();
                  confirmApproveCompany(row);
                }
              }}
            />
          </div>
        }
        confirmLabel={t("deleteRequests.approveCompany.confirm")}
        cancelLabel={t("deleteRequests.approveCompany.cancel")}
        busy={busy}
        onCancel={close}
        onConfirm={() => row && confirmApproveCompany(row)}
      />
      <ConfirmDialog
        open={asking?.kind === "approveSubAdmin"}
        title={t("deleteRequests.approveSubAdmin.title", { name: row?.name ?? "" })}
        message={t("deleteRequests.approveSubAdmin.message", { name: row?.name ?? "" })}
        confirmLabel={t("deleteRequests.approveSubAdmin.confirm")}
        cancelLabel={t("deleteRequests.approveSubAdmin.cancel")}
        busy={busy}
        onCancel={close}
        onConfirm={() => row && decide(row, "approve")}
      />
      <ConfirmDialog
        open={asking?.kind === "reject"}
        title={t("deleteRequests.rejectDialog.title", { name: row?.name ?? "" })}
        message={
          <div className="flex flex-col gap-4">
            <p>{t("deleteRequests.rejectDialog.message")}</p>
            <TextArea
              ref={reasonRef}
              label={t("deleteRequests.rejectDialog.reason")}
              help={t("deleteRequests.rejectDialog.reasonHelp")}
              value={reason}
              error={reasonError ?? undefined}
              maxLength={REJECT_REASON_MAX + 50}
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError(null);
              }}
            />
          </div>
        }
        confirmLabel={t("deleteRequests.rejectDialog.confirm")}
        cancelLabel={t("deleteRequests.rejectDialog.cancel")}
        busy={busy}
        onCancel={close}
        onConfirm={() => row && confirmReject(row)}
      />
    </div>
  );
}
