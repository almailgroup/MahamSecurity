"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import moment from "moment-timezone";
import { toast } from "react-toastify";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, RefreshCw, X } from "lucide-react";
import { closePeerVerificationApi, getPeerVerificationsApi } from "@/actions/peerVerificationAction";
import { sitesList } from "@/actions/siteAction";
import { UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";
import Loading from "@/components/common/loader";
import { DataTable } from "@/components/common/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import DatePickerRange from "@/components/ui/DatePicker";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import AssignPeerVerificationModal from "@/modals/AssignPeerVerificationModal";
import PeerVerificationViewModal from "@/modals/PeerVerificationViewModal";
import PermissionDenied from "@/components/common/PermissionDenied";

const STATUS = {
  PENDING: 0,
  VERIFIED: 1,
  FAILED: 2,
  CLOSED: 3,
} as const;

const FAILURE = {
  DEADLINE: 1,
  OUTSIDE_SITE: 2,
  CHECKED_OUT: 3,
} as const;

type Person = { _id?: string; name?: string; userType?: number };

const COMPANY_SIDE = [UserType.COMPANY, UserType.COMPANY_ROLE];

const sameSideCanClose = (actorType: number, creatorType?: number) => {
  if (creatorType === undefined || Number.isNaN(creatorType)) return false;
  if (COMPANY_SIDE.includes(creatorType)) return COMPANY_SIDE.includes(actorType);
  if (creatorType === UserType.SITE_SUPERVISOR) return actorType === UserType.SITE_SUPERVISOR;
  if (creatorType === UserType.SITE_MANAGEMENT) return actorType === UserType.SITE_MANAGEMENT;
  return false;
};

type PeerVerificationRow = {
  _id: string;
  status: number;
  failureReason?: number | null;
  photoUrl?: string | null;
  submitNote?: string | null;
  capturedAt?: string | null;
  deadlineAt?: string;
  createdAt?: string;
  reviewNote?: string | null;
  guard?: Person;
  assignedBy?: Person;
  colleague?: Person | null;
  assignedColleagues?: Person[];
  site?: Person;
};

const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveImageUrl = (url?: string | null) => {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  if (!BASE_IMAGE_URL) return trimmed;
  return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${trimmed.replace(/^\//, "")}`;
};

const PeerVerificationList = ({
  t,
  lng,
}: {
  t: (key: string, options?: Record<string, unknown>) => string;
  lng: string;
}) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const userType = Number(adminData?.userType);
  const isCompanyRole = userType === UserType.COMPANY_ROLE;
  const canListPeerVerification =
    [UserType.COMPANY, UserType.SITE_SUPERVISOR, UserType.SITE_MANAGEMENT].includes(userType) ||
    (isCompanyRole && permissions.includes("peer_verification_list"));
  const canAssignPeerVerification =
    [UserType.COMPANY, UserType.SITE_SUPERVISOR].includes(userType) ||
    (isCompanyRole && permissions.includes("peer_verification_add"));
  const canReassignPeerVerification =
    [UserType.COMPANY, UserType.SITE_SUPERVISOR].includes(userType) ||
    (isCompanyRole && permissions.includes("peer_verification_update"));
  const canClosePeerVerification =
    [UserType.COMPANY, UserType.SITE_SUPERVISOR].includes(userType) ||
    (isCompanyRole && permissions.includes("peer_verification_close"));
  const canViewPhoto =
    [UserType.COMPANY, UserType.SITE_SUPERVISOR].includes(userType) ||
    (isCompanyRole && permissions.includes("peer_verification_view"));
  const queryClient = useQueryClient();
  const tz = adminData?.attendanceTimezone || moment.tz.guess();
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [searchInputValue, setSearchInputValue] = useState("");
  const [siteFilter, setSiteFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [reassignRow, setReassignRow] = useState<PeerVerificationRow | null>(null);
  const [closeRow, setCloseRow] = useState<PeerVerificationRow | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [closing, setClosing] = useState(false);
  const [detailRow, setDetailRow] = useState<PeerVerificationRow | null>(null);

  const showSiteFilter = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType);
  const formattedFromDate = startDate ? formatDateInTimezone(startDate, tz, "YYYY-MM-DD") : undefined;
  const formattedToDate = endDate ? formatDateInTimezone(endDate, tz, "YYYY-MM-DD") : undefined;

  const statusLabel = (status: number) => {
    if (status === STATUS.VERIFIED) return t("peer_verification.verified");
    if (status === STATUS.FAILED) return t("peer_verification.failed");
    if (status === STATUS.CLOSED) return t("peer_verification.closed");
    return t("peer_verification.pending");
  };

  const reasonLabel = (reason?: number | null) => {
    if (reason === FAILURE.DEADLINE) return t("peer_verification.reason_deadline");
    if (reason === FAILURE.OUTSIDE_SITE) return t("peer_verification.reason_outside");
    if (reason === FAILURE.CHECKED_OUT) return t("peer_verification.reason_checked_out");
    return "";
  };

  const { data: siteOptions = [] } = useQuery(
    ["sitesForPeerVerification", userType],
    async () => {
      const response = await sitesList({ page: 1, limit: 500 });
      if (response?.status === 2) return [];
      return (response.data as { _id: string; name: string }[]) ?? [];
    },
    { enabled: showSiteFilter && !!adminData, staleTime: 60_000, refetchOnWindowFocus: false }
  );

  const { data = [], isLoading, isLoading: isListLoading } = useQuery(
    ["peerVerifications", currentPage, limit, searchText, siteFilter, statusFilter, startDate, endDate],
    async () => {
      const response = await getPeerVerificationsApi({
        page: currentPage,
        limit,
        search: searchText.trim() || undefined,
        siteId: siteFilter.trim() || undefined,
        status: statusFilter === "all" ? undefined : Number(statusFilter),
        fromDate: formattedFromDate,
        toDate: formattedToDate,
      });
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      setTotal(response?.meta?.total || 0);
      return (response?.data as PeerVerificationRow[]) || [];
    },
    { keepPreviousData: true, refetchOnWindowFocus: false, enabled: !!adminData && canListPeerVerification }
  );

  const closeRequest = async () => {
    if (!closeRow) return;
    setClosing(true);
    const response = await closePeerVerificationApi(closeRow._id, reviewNote.trim() || undefined);
    setClosing(false);
    if (response?.status === 2) {
      handleApiError(response);
      return;
    }
    toast.success(response?.message || t("peer_verification.close"));
    setCloseRow(null);
    setReviewNote("");
    queryClient.invalidateQueries(["peerVerifications"]);
  };

  const columns: ColumnDef<PeerVerificationRow>[] = useMemo(
    () => {
      const tableColumns: ColumnDef<PeerVerificationRow>[] = [
      {
        id: "id",
        header: t("guard_module.id") || "Id",
        cell: ({ row }) => <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>,
      },
      {
        id: "guard",
        header: t("peer_verification.guard"),
        cell: ({ row }) => row.original.guard?.name || "-",
      },
      {
        id: "colleague",
        header: t("peer_verification.colleague"),
        cell: ({ row }) =>
          row.original.colleague?.name ||
          row.original.assignedColleagues?.map((person) => person.name).filter(Boolean).join(", ") ||
          "-",
      },
      {
        id: "assignedBy",
        header: t("peer_verification.assigned_by"),
        cell: ({ row }) => row.original.assignedBy?.name || "-",
      },
      {
        id: "site",
        header: t("attendance.site_name"),
        cell: ({ row }) => row.original.site?.name || "-",
      },
      {
        id: "deadlineAt",
        header: t("peer_verification.deadline"),
        cell: ({ row }) =>
          row.original.deadlineAt
            ? formatDateInTimezone(row.original.deadlineAt, tz, "MMM DD, YYYY HH:mm")
            : "-",
      },
      {
        id: "status",
        header: t("peer_verification.status"),
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === STATUS.VERIFIED ? "success" : status === STATUS.FAILED ? "danger" : "secondary";
          const reason = reasonLabel(row.original.failureReason);
          return (
            <div className="space-y-1">
              <Badge variant={variant}>{statusLabel(status)}</Badge>
              {reason ? <p className="text-xs text-muted-foreground">{reason}</p> : null}
            </div>
          );
        },
      },
    ];

      const showActions =
        canListPeerVerification ||
        canClosePeerVerification ||
        canReassignPeerVerification;

      if (showActions) {
        tableColumns.push({
          id: "actions",
          header: t("company_module.actions"),
          cell: ({ row }) => (
            <TooltipProvider>
              <div className="flex items-center gap-2">
                {canListPeerVerification ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon-sm"
                        variant="lightPrimary"
                        onClick={() => setDetailRow(row.original)}
                      >
                        <EyeIcon size={18} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t("peer_verification.view_details")}</p>
                    </TooltipContent>
                  </Tooltip>
                ) : null}
                {canClosePeerVerification &&
                sameSideCanClose(userType, row.original.assignedBy?.userType) &&
                (row.original.status === STATUS.PENDING || row.original.status === STATUS.FAILED) ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon-sm"
                        variant="lightDanger"
                        onClick={() => {
                          setCloseRow(row.original);
                          setReviewNote("");
                        }}
                      >
                        <X size={18} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t("peer_verification.close")}</p>
                    </TooltipContent>
                  </Tooltip>
                ) : null}
                {canReassignPeerVerification && row.original.status === STATUS.FAILED ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon-sm"
                        variant="lightSuccess"
                        onClick={() => setReassignRow(row.original)}
                      >
                        <RefreshCw size={18} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t("peer_verification.assign_again")}</p>
                    </TooltipContent>
                  </Tooltip>
                ) : null}
              </div>
            </TooltipProvider>
          ),
        });
      }

      return tableColumns;
    },
    [t, lng, limit, currentPage, tz, data, userType, canListPeerVerification, canClosePeerVerification, canReassignPeerVerification]
  );

  if (!canListPeerVerification) return <PermissionDenied />;

  if (isLoading && !data.length) return <Loading />;

  return (
    <>
      <DataTable
        columns={columns}
        data={data}
        totalCount={total}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil(total / limit) || 1}
        onPageChange={setCurrentPage}
        handleLimitChange={(value) => {
          setLimit(value);
          setCurrentPage(1);
        }}
        showCheckbox={false}
        showPagination
        isLoading={isListLoading}
        inlineHeaderFilters
        headerActions={
          canAssignPeerVerification ? (
            <Button onClick={() => setAssignOpen(true)}>{t("peer_verification.assign")}</Button>
          ) : null
        }
        headerFilters={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              placeholder={t("common.search")}
              value={searchInputValue}
              onChange={setSearchInputValue}
              onSearch={() => {
                setSearchText(searchInputValue.trim());
                setCurrentPage(1);
              }}
              onClear={() => {
                setSearchInputValue("");
                setSearchText("");
                setCurrentPage(1);
              }}
              className="w-[260px] shrink-0"
            />
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                <SelectValue placeholder={t("peer_verification.all_statuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">{t("peer_verification.all_statuses")}</SelectItem>
                  <SelectItem value={String(STATUS.PENDING)}>{t("peer_verification.pending")}</SelectItem>
                  <SelectItem value={String(STATUS.VERIFIED)}>{t("peer_verification.verified")}</SelectItem>
                  <SelectItem value={String(STATUS.FAILED)}>{t("peer_verification.failed")}</SelectItem>
                  <SelectItem value={String(STATUS.CLOSED)}>{t("peer_verification.closed")}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            {showSiteFilter ? (
              <Select
                value={siteFilter || "all"}
                onValueChange={(value) => {
                  setSiteFilter(value === "all" ? "" : value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                  <SelectValue placeholder={t("peer_verification.all_sites")} />
                </SelectTrigger>
                <SelectContent showSearch searchPlaceholder={t("peer_verification.search_site")}>
                  <SelectGroup>
                    <SelectItem value="all">{t("peer_verification.all_sites")}</SelectItem>
                    {siteOptions.map((site) => (
                      <SelectItem key={site._id} value={site._id}>
                        {site.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}
            <div className="w-[220px] shrink-0">
              <DatePickerRange
                className="!px-0 w-full"
                noMaxDate={false}
                startDate={startDate}
                endDate={endDate}
                setStartDate={(date) => {
                  setStartDate(date);
                  setCurrentPage(1);
                }}
                setEndDate={(date) => {
                  setEndDate(date);
                  setCurrentPage(1);
                }}
                timezone={tz}
              />
            </div>
          </div>
        }
      />

      <AssignPeerVerificationModal
        open={assignOpen || !!reassignRow}
        onClose={() => {
          setAssignOpen(false);
          setReassignRow(null);
        }}
        t={t}
        presetGuard={
          reassignRow?.guard?._id
            ? { id: reassignRow.guard._id, name: reassignRow.guard.name || "-" }
            : null
        }
        reassignId={reassignRow?._id || null}
      />

      <Dialog open={!!closeRow} onOpenChange={(open) => !open && setCloseRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("peer_verification.close")}</DialogTitle>
          </DialogHeader>
          <div className="px-6 pb-4 pt-5">
            <Textarea
              value={reviewNote}
              maxLength={500}
              onChange={(event) => setReviewNote(event.target.value)}
              placeholder={t("peer_verification.review_note")}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseRow(null)} disabled={closing}>
              {t("common.cancel") || "Cancel"}
            </Button>
            <Button onClick={closeRequest} disabled={closing}>
              {t("peer_verification.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PeerVerificationViewModal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        row={detailRow}
        imageUrl={canViewPhoto && detailRow?.photoUrl ? resolveImageUrl(detailRow.photoUrl) : ""}
        timezone={tz}
        statusLabel={detailRow ? statusLabel(detailRow.status) : ""}
        statusVariant={
          detailRow?.status === STATUS.VERIFIED
            ? "success"
            : detailRow?.status === STATUS.FAILED
              ? "danger"
              : "secondary"
        }
        reasonLabel={detailRow ? reasonLabel(detailRow.failureReason) : undefined}
        t={t}
      />
    </>
  );
};

export default PeerVerificationList;
