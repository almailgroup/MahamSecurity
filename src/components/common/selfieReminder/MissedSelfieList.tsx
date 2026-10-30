"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import moment from "moment-timezone";
import { Camera, Check, Download, EyeIcon, History, Image as ImageIcon, Undo2, X } from "lucide-react";
import { toast } from "react-toastify";
import {
  exportMissedSelfieRemindersApi,
  getMissedSelfieRemindersApi,
  revokeSelfieReminderApi,
} from "@/actions/selfieReminderAction";
import RevokePenaltyModal from "@/modals/RevokePenaltyModal";
import { sitesList } from "@/actions/siteAction";
import { AttendanceApprovalStatus, ExportFormat, UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";
import { DataTable } from "@/components/common/tables/DataTable";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import DatePickerRange from "@/components/ui/DatePicker";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  EntityDetailLink,
  resolveCompanyIdForDetailLink,
  resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import {
  canUserActOnSelfieReminder,
  getSelfieReminderActorStatus,
} from "@/helpers/selfieReminderApprovalStatusHelper";
import {
  getActorStatusLabel,
  getActorStatusVariant,
} from "@/helpers/attendanceApprovalStatusHelper";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatLocalizedShiftLabel } from "@/helpers/shiftNameHelper";
import SelfiePreviewModal from "@/components/common/attendance/SelfiePreviewModal";
import SendSelfieReminderModal from "./SendSelfieReminderModal";
import ReviewSelfieReminderModal from "./ReviewSelfieReminderModal";
import {
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
} from "@/helpers/selfieReminderTypes";

const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveSelfieImageUrl = (url?: string | null) => {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  if (!BASE_IMAGE_URL) return trimmed;
  return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${trimmed.replace(/^\//, "")}`;
};

type MissedSelfieRow = {
  _id: string;
  sentAt?: string;
  deadlineAt?: string;
  warningAt?: string;
  graceDeadlineAt?: string;
  reviewedAt?: string;
  guardReason?: string | null;
  selfieImageUrl?: string | null;
  reviewDecision?: number | null;
  reviewAction?: number | null;
  reviewNotes?: string | null;
  siteReviewDecision?: number | null;
  siteReviewAction?: number | null;
  siteReviewNotes?: string | null;
  siteStatus?: number | null;
  companyStatus?: number | null;
  siteReviewedBy?: string | null;
  companyReviewedBy?: string | null;
  requestedByUserType?: number | null;
  penaltyId?: string | null;
  penalty?: {
    sitePenaltyAmount?: number | null;
    companyPenaltyAmount?: number | null;
  } | null;
  status?: number;
  actionStatus?: number;
  source?: number;
  requestedBy?: string | null;
  isDayFinalAttendanceAction?: boolean;
  hasPreviousDayFinalAction?: boolean;
  previousDayFinalActionLabel?: string | null;
  previousDayFinalRejectionActionType?: number | null;
  previousDayFinalPenaltyAmount?: number | null;
  previousDayFinalSource?: string | null;
  dayFinalRevoked?: boolean;
  dayFinalRevokeReason?: string | null;
  guard?: { name?: string };
  site?: { name?: string };
  requestedByUser?: { name?: string; userType?: number } | null;
  shift?: { shiftName?: string; startTime?: string; endTime?: string };
};

const SELFIE_REMINDER_SOURCE_SCHEDULED = 1;

type ListTab = "sent" | "responded" | "missed" | "resolved" | "dayFinal";

const STATUS_SENT = 2;
const STATUS_RESPONDED = 3;
const STATUS_WARNING = 5;
  const STATUS_REASON = 6;
const STATUS_MISSED = 4;
const STATUS_RESOLVED = 7;
const DAY_FINAL_REVIEW_ACTIONS = new Set([
  SelfieReminderReviewAction.ABSENT,
  SelfieReminderReviewAction.HALF_DAY,
  SelfieReminderReviewAction.PENALTY,
]);

const isDayFinalActionRow = (row: MissedSelfieRow): boolean => {
  if (row.dayFinalRevoked) return false;
  if (Number(row.status) !== STATUS_RESOLVED) return false;
  return DAY_FINAL_REVIEW_ACTIONS.has(Number(row.reviewAction) as SelfieReminderReviewAction);
};

const MissedSelfieList = ({
  t,
  lng,
  dayFinalActionsOnly = false,
  lockedDateRange = null,
  hideSendReminder = false,
  assigneeUserType,
}: {
  t: (key: string, options?: Record<string, unknown>) => string;
  lng: string;
  /** Penalties module: only Absent / Half day / Penalty outcomes */
  dayFinalActionsOnly?: boolean;
  lockedDateRange?: { from: Date; to: Date } | null;
  hideSendReminder?: boolean;
  /** Penalties workforce tab: Guard or Site Supervisor assignee filter */
  assigneeUserType?: number;
}) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions = [] } = permissionProvider();
  const userType = Number(adminData?.userType);
  const params = useParams() as { webUser?: string };
  const router = useRouter();
  const searchParams = useSearchParams();
  const webUser = params?.webUser || "";
  const companyId = resolveCompanyIdForDetailLink(adminData);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [searchInputValue, setSearchInputValue] = useState("");
  const [siteFilter, setSiteFilter] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(
    lockedDateRange?.from ?? null
  );
  const [endDate, setEndDate] = useState<Date | null>(lockedDateRange?.to ?? null);
  const effectiveStartDate = lockedDateRange?.from ?? startDate;
  const effectiveEndDate = lockedDateRange?.to ?? endDate;
  const tabFromUrl = String(searchParams?.get("tab") || "").toLowerCase();
  const initialTab: ListTab = dayFinalActionsOnly
    ? "dayFinal"
    : tabFromUrl === "sent" ||
        tabFromUrl === "responded" ||
        tabFromUrl === "missed" ||
        tabFromUrl === "resolved"
      ? tabFromUrl
      : "missed";
  /** Default to Missed — matches pending actionable selfie cases. */
  const [listTab, setListTab] = useState<ListTab>(initialTab);
  /** Penalties Selfie must always request day-final outcomes — never pending missed. */
  const effectiveListType: ListTab = dayFinalActionsOnly ? "dayFinal" : listTab;
  const [sendOpen, setSendOpen] = useState(false);
  const [reviewRow, setReviewRow] = useState<MissedSelfieRow | null>(null);
  const [reviewMode, setReviewMode] = useState<"accept" | "reject" | "apply" | "history">(
    "apply"
  );
  const [revokeRow, setRevokeRow] = useState<MissedSelfieRow | null>(null);
  const [previewSelfieUrl, setPreviewSelfieUrl] = useState("");
  const [previewSelfieAlt, setPreviewSelfieAlt] = useState("");
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const queryClient = useQueryClient();
  const tz = adminData?.attendanceTimezone || moment.tz.guess();

  const refreshSelfiePendingCounts = () => {
    queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
    queryClient.invalidateQueries(["todayAttendanceSummary"]);
    queryClient.invalidateQueries(["missedSelfieReminders"]);
  };

  const showSiteFilter = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType);
  /** Site management: view list/details only — no send / approve / reject. */
  const canTakeSelfieActions = [
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_SUPERVISOR,
  ].includes(userType);
  const canSend =
    userType === UserType.COMPANY ||
    userType === UserType.SITE_SUPERVISOR ||
    (userType === UserType.COMPANY_ROLE &&
      permissions.includes("missed_selfie_send"));
  const canRevokeSelfie =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("penalty_review"));
  const currentUserId = String(adminData?._id || (adminData as { id?: string } | null)?.id || "");

  /** Company finalizes; site supervisor may recommend on open rows for their sites. */
  const canActOnReminder = (row: MissedSelfieRow) => {
    if (!canTakeSelfieActions) return false;
    return canUserActOnSelfieReminder(row, userType, currentUserId);
  };

  const isRevocableSelfieAction = (action?: number | null) =>
    action === SelfieReminderReviewAction.ABSENT ||
    action === SelfieReminderReviewAction.HALF_DAY ||
    action === SelfieReminderReviewAction.PENALTY;

  const canRevokeRow = (row: MissedSelfieRow) => {
    if (!canRevokeSelfie || row.dayFinalRevoked) return false;
    if (!row.isDayFinalAttendanceAction) return false;
    if (row.reviewDecision !== SelfieReminderReviewDecision.REJECTED) return false;
    return isRevocableSelfieAction(row.reviewAction);
  };

  const getDayFinalOwnership = (
    row: MissedSelfieRow
  ): "current" | "replaced" | "revoked" | null => {
    if (row.isDayFinalAttendanceAction) return "current";
    if (row.reviewDecision !== SelfieReminderReviewDecision.REJECTED) return null;
    if (!isRevocableSelfieAction(row.reviewAction)) return null;
    if (row.dayFinalRevoked) return "revoked";
    return "replaced";
  };

  const { mutateAsync: revokeSelfieMutation } = useMutation(
    async (payload: {
      reminderId: string;
      revokeReason?: string;
      attendanceAction?: "approve" | "keep_previous";
    }) => revokeSelfieReminderApi(payload.reminderId, payload),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          toast.error((data as any)?.error?.error || t("common.failed"));
          return;
        }
        toast.success(data?.message || t("penalty.revoke_success") || "Revoked");
        setRevokeRow(null);
        refreshSelfiePendingCounts();
        queryClient.invalidateQueries(["attendance-list"]);
        refetch();
      },
      onError: (error: any) => {
        toast.error(error?.message || t("common.failed"));
      },
    }
  );

  const formattedFromDate = effectiveStartDate
    ? formatDateInTimezone(effectiveStartDate, tz, "YYYY-MM-DD")
    : undefined;
  const formattedToDate = effectiveEndDate
    ? formatDateInTimezone(effectiveEndDate, tz, "YYYY-MM-DD")
    : undefined;

  const { data: siteOptions = [], isLoading: isSiteOptionsLoading } = useQuery(
    useMemo(() => ["sitesForMissedSelfieFilter", userType], [userType]),
    async () => {
      const response = await sitesList({
        page: 1,
        limit: 500,
        // Filter dropdown only — do not require site_list for missed-selfie access
        isPermission: true,
      });
      if (response?.status === 2) {
        // Avoid redirecting to permission_denied for optional filter data
        return [];
      }
      return (response.data as { _id: string; name: string }[]) ?? [];
    },
    {
      enabled: showSiteFilter && !!adminData,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    }
  );

  const {
    data = [],
    isLoading,
    refetch,
  } = useQuery(
    useMemo(
      () => [
        "missedSelfieReminders",
        dayFinalActionsOnly ? "penalties-dayFinal" : "inbox",
        effectiveListType,
        currentPage,
        limit,
        searchText,
        siteFilter,
        startDate,
        endDate,
        assigneeUserType,
        formattedFromDate,
        formattedToDate,
      ],
      [
        dayFinalActionsOnly,
        effectiveListType,
        currentPage,
        limit,
        searchText,
        siteFilter,
        startDate,
        endDate,
        assigneeUserType,
        formattedFromDate,
        formattedToDate,
      ]
    ),
    async () => {
      const response = await getMissedSelfieRemindersApi({
        page: currentPage,
        limit,
        search: searchText.trim() || undefined,
        siteId: siteFilter.trim() || undefined,
        fromDate: formattedFromDate,
        toDate: formattedToDate,
        listType: effectiveListType,
        assigneeUserType,
      });
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      const rows = (response?.data as MissedSelfieRow[]) || [];
      // Safety net: Penalties Selfie never shows pending missed / in-review rows
      if (dayFinalActionsOnly) {
        const dayFinalRows = rows.filter(isDayFinalActionRow);
        setTotal(
          dayFinalRows.length === rows.length
            ? Number(response?.meta?.total || dayFinalRows.length)
            : dayFinalRows.length
        );
        return dayFinalRows;
      }
      setTotal(response?.meta?.total || 0);
      return rows;
    },
    {
      // Do not keep previous tab rows — Sent was briefly showing Missed data.
      keepPreviousData: false,
      refetchOnWindowFocus: false,
      enabled: !!adminData,
    }
  );

  const selectListTab = (key: ListTab) => {
    setListTab(key);
    setCurrentPage(1);
    const next = new URLSearchParams(searchParams?.toString() || "");
    next.set("tab", key);
    router.replace(`?${next.toString()}`, { scroll: false });
  };

  const submitSearch = () => {
    setSearchText(searchInputValue.trim());
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchInputValue("");
    setSearchText("");
    setCurrentPage(1);
  };

  const handleExport = async (exportType: ExportFormat) => {
    const isExcel = exportType === ExportFormat.EXCEL;
    try {
      isExcel ? setIsDownloadingExcel(true) : setIsDownloadingPdf(true);
      const response = await exportMissedSelfieRemindersApi(
        {
          search: searchText.trim() || undefined,
          siteId: siteFilter.trim() || undefined,
          fromDate: formattedFromDate,
          toDate: formattedToDate,
          listType: effectiveListType,
          assigneeUserType,
        },
        exportType
      );
      if (!response || response.error) {
        toast.error(
          isExcel
            ? t("common.download_excel_error") || "Error downloading Excel"
            : t("common.download_pdf_error") || "Error downloading PDF"
        );
        return;
      }

      const extension = isExcel ? "xlsx" : "pdf";
      const mimeType = isExcel
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "application/pdf";
      const blob = new Blob([new Uint8Array(response)], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `missed-selfie-actions-report-${moment().format("YYYYMMDDHHmmss")}.${extension}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(t("common.download_success") || "Report downloaded successfully");
    } catch (error) {
      console.error(error);
      toast.error(
        isExcel
          ? t("common.download_excel_error") || "Error downloading Excel"
          : t("common.download_pdf_error") || "Error downloading PDF"
      );
    } finally {
      isExcel ? setIsDownloadingExcel(false) : setIsDownloadingPdf(false);
    }
  };

  const statusLabel = (status?: number) => {
    if (status === STATUS_SENT) return t("selfie_reminder.status_sent");
    if (status === STATUS_RESPONDED) return t("selfie_reminder.status_responded");
    if (status === STATUS_WARNING) return t("selfie_reminder.status_warning");
    if (status === STATUS_REASON) return t("selfie_reminder.status_reason_review");
    if (status === STATUS_RESOLVED) return t("selfie_reminder.status_resolved");
    if (status === STATUS_MISSED) return t("selfie_reminder.status_missed");
    return t("selfie_reminder.missed_selfie_status_pending");
  };

  const decisionLabel = (decision?: number | null) => {
    if (decision === SelfieReminderReviewDecision.ACCEPTED) {
      return t("selfie_reminder.approve");
    }
    if (decision === SelfieReminderReviewDecision.REJECTED) {
      return t("selfie_reminder.reject");
    }
    return "-";
  };

  const reviewActionLabel = (action?: number | null) => {
    if (action === SelfieReminderReviewAction.ABSENT) {
      return t("selfie_reminder.action_absent");
    }
    if (action === SelfieReminderReviewAction.HALF_DAY) {
      return t("selfie_reminder.action_half_day");
    }
    if (action === SelfieReminderReviewAction.PENALTY) {
      return t("selfie_reminder.action_penalty");
    }
    return "-";
  };

  const columns: ColumnDef<MissedSelfieRow>[] = useMemo(
    () => [
      {
        id: "id",
        header: t("guard_module.id") || "Id",
        cell: ({ row }) => (
          <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
        ),
      },
      {
        accessorKey: "guard.name",
        header:
          Number(assigneeUserType) === UserType.SITE_SUPERVISOR
            ? t("scheduling.supervisor_name") ||
              t("penalty.supervisor_name") ||
              "Supervisor Name"
            : t("scheduling.employee_name") ||
              t("penalty.employee_name") ||
              t("penalty.guard_name") ||
              "Employee Name",
        cell: ({ row }) => (
          <EntityDetailLink
            kind="guard"
            name={row.original.guard?.name}
            entityId={resolveEntityId(row.original.guard)}
            lng={lng}
            webUser={webUser}
            companyId={companyId}
          />
        ),
      },
      {
        accessorKey: "site.name",
        header: t("attendance.site_name"),
        cell: ({ row }) => (
          <EntityDetailLink
            kind="site"
            name={row.original.site?.name}
            entityId={resolveEntityId(row.original.site)}
            lng={lng}
            webUser={webUser}
            companyId={companyId}
          />
        ),
      },
      {
        id: "sentBy",
        header: t("selfie_reminder.sent_by"),
        cell: ({ row }) => {
          const senderName = row.original.requestedByUser?.name?.trim();
          if (senderName) return <span className="text-sm">{senderName}</span>;
          if (Number(row.original.source) === SELFIE_REMINDER_SOURCE_SCHEDULED) {
            return (
              <span className="text-sm text-muted-foreground">
                {t("selfie_reminder.sent_by_system")}
              </span>
            );
          }
          return "-";
        },
      },
      {
        id: "shift",
        header: t("selfie_reminder.missed_selfie_shift"),
        cell: ({ row }) => {
          const shift = row.original.shift;
          if (!shift?.shiftName) return "-";
          return (
            <span className="text-sm">{formatLocalizedShiftLabel(shift, lng)}</span>
          );
        },
      },
      {
        accessorKey: "sentAt",
        header: t("selfie_reminder.missed_selfie_sent_at"),
        cell: ({ row }) =>
          row.original.sentAt
            ? formatDateInTimezone(row.original.sentAt, tz, "MMM DD, YYYY HH:mm")
            : "-",
      },
      {
        id: "deadlineAt",
        header: t("selfie_reminder.missed_selfie_deadline"),
        cell: ({ row }) => {
          // After warning, show grace end (2nd window); otherwise first deadline.
          const endAt =
            row.original.graceDeadlineAt || row.original.deadlineAt;
          return endAt
            ? formatDateInTimezone(endAt, tz, "MMM DD, YYYY HH:mm")
            : "-";
        },
      },
      ...(listTab === "responded" ||
      listTab === "missed" ||
      listTab === "resolved" ||
      listTab === "dayFinal"
        ? [
            {
              id: "selfieImage",
              header:
                t("selfie_reminder.selfie_or_reason") ||
                t("selfie_reminder.uploaded_selfie"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => {
                const imageUrl = resolveSelfieImageUrl(row.original.selfieImageUrl);
                const reason = String(row.original.guardReason || "").trim();
                if (imageUrl) {
                  return (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="lightPrimary"
                            onClick={() => {
                              setPreviewSelfieUrl(imageUrl);
                              setPreviewSelfieAlt(
                                row.original.guard?.name || "Selfie"
                              );
                            }}
                          >
                            <ImageIcon size={18} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{t("selfie_reminder.view_uploaded_selfie")}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  );
                }
                if (reason) {
                  return (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="max-w-[220px] truncate text-sm text-foreground cursor-default block">
                            {reason}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <p className="text-xs font-medium mb-1">
                            {t("selfie_reminder.guard_reason")}
                          </p>
                          <p className="whitespace-pre-wrap">{reason}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  );
                }
                return "-";
              },
            } as ColumnDef<MissedSelfieRow>,
          ]
        : []),
      {
        id: "status",
        header: t("attendance.attendance_status"),
        cell: ({ row }) => (
          <Badge variant="secondary">{statusLabel(row.original.status)}</Badge>
        ),
      },
      ...(listTab === "missed" || listTab === "resolved" || listTab === "dayFinal"
        ? [
            {
              id: "siteStatus",
              header: t("attendance.approval_site_status"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => {
                const { siteStatus, companyStatus } = getSelfieReminderActorStatus(
                  row.original
                );
                const recommended =
                  (siteStatus === AttendanceApprovalStatus.APPROVED ||
                    siteStatus === AttendanceApprovalStatus.REJECTED) &&
                  companyStatus === AttendanceApprovalStatus.PENDING;
                const escalated =
                  siteStatus === AttendanceApprovalStatus.ESCALATED;
                return (
                  <div className="flex flex-col gap-1">
                    <Badge variant={getActorStatusVariant(siteStatus) as any}>
                      {getActorStatusLabel(siteStatus, t)}
                    </Badge>
                    {escalated ? (
                      <span
                        className="text-[11px] text-muted-foreground"
                        title={
                          t("selfie_reminder.escalated_tooltip") ||
                          "No site supervisor response in time, or none assigned"
                        }
                      >
                        {t("leave.escalated_to_company") || "Escalated to company"}
                      </span>
                    ) : null}
                    {recommended ? (
                      <span className="text-[11px] text-muted-foreground">
                        {t("selfie_reminder.site_recommendation") || "Recommendation"}
                      </span>
                    ) : null}
                  </div>
                );
              },
            } as ColumnDef<MissedSelfieRow>,
            {
              id: "companyStatus",
              header: t("attendance.approval_company_status"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => {
                const { companyStatus } = getSelfieReminderActorStatus(row.original);
                return (
                  <Badge variant={getActorStatusVariant(companyStatus) as any}>
                    {getActorStatusLabel(companyStatus, t)}
                  </Badge>
                );
              },
            } as ColumnDef<MissedSelfieRow>,
          ]
        : []),
      ...(listTab === "resolved" || listTab === "dayFinal"
        ? [
            {
              id: "reviewDecision",
              header: t("selfie_reminder.decision"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => (
                <Badge variant="secondary">
                  {decisionLabel(row.original.reviewDecision)}
                </Badge>
              ),
            } as ColumnDef<MissedSelfieRow>,
            {
              id: "reviewAction",
              header: t("selfie_reminder.review_action"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => {
                const ownership = getDayFinalOwnership(row.original);
                const actionText =
                  listTab === "dayFinal" ||
                  row.original.reviewDecision ===
                    SelfieReminderReviewDecision.REJECTED
                    ? reviewActionLabel(row.original.reviewAction)
                    : "-";
                return (
                  <div className="flex min-w-[9.5rem] flex-col items-start gap-1">
                    <span className="text-sm whitespace-nowrap">{actionText}</span>
                    {ownership === "current" && (
                      <Badge
                        variant="lightSuccess"
                        size="sm"
                        className="whitespace-nowrap dark:text-green-400"
                      >
                        {t("attendance.approval_current_final_action")}
                      </Badge>
                    )}
                    {ownership === "replaced" && (
                      <Badge
                        variant="lightGray"
                        size="sm"
                        className="whitespace-nowrap"
                      >
                        {t("attendance.approval_replaced_by_newer")}
                      </Badge>
                    )}
                    {ownership === "revoked" && (
                      <Badge
                        variant="lightWarning"
                        size="sm"
                        className="whitespace-nowrap"
                      >
                        {t("attendance.approval_action_revoked")}
                      </Badge>
                    )}
                  </div>
                );
              },
            } as ColumnDef<MissedSelfieRow>,
            {
              id: "penaltyAmount",
              header: t("selfie_reminder.penalty_amount"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => {
                const isPenalty =
                  row.original.reviewDecision ===
                    SelfieReminderReviewDecision.REJECTED &&
                  row.original.reviewAction === SelfieReminderReviewAction.PENALTY;
                if (!isPenalty) return <span className="text-sm">-</span>;
                const amount =
                  row.original.penalty?.sitePenaltyAmount ??
                  row.original.penalty?.companyPenaltyAmount;
                return (
                  <span className="text-sm">
                    {amount != null && Number(amount) > 0
                      ? Number(amount).toFixed(2)
                      : "-"}
                  </span>
                );
              },
            } as ColumnDef<MissedSelfieRow>,
            {
              id: "reviewNotes",
              header: t("selfie_reminder.review_notes"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => (
                <span className="text-sm line-clamp-2 max-w-[220px]">
                  {row.original.reviewNotes || "-"}
                </span>
              ),
            } as ColumnDef<MissedSelfieRow>,
            {
              id: "reviewedAt",
              header: t("selfie_reminder.reviewed_at"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) =>
                row.original.reviewedAt
                  ? formatDateInTimezone(
                      row.original.reviewedAt,
                      tz,
                      "MMM DD, YYYY HH:mm"
                    )
                  : "-",
            } as ColumnDef<MissedSelfieRow>,
          ]
        : []),
      ...(listTab === "responded" ||
      listTab === "missed" ||
      listTab === "resolved" ||
      listTab === "dayFinal"
        ? [
            {
              id: "actions",
              header: t("common.actions"),
              cell: ({ row }: { row: { original: MissedSelfieRow } }) => (
                <TooltipProvider>
                  <div className="flex items-center gap-2">
                    {listTab === "resolved" ||
                    listTab === "responded" ||
                    listTab === "dayFinal" ? (
                      <>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="lightPrimary"
                              onClick={() => {
                                setReviewRow(row.original);
                                setReviewMode("history");
                              }}
                            >
                              {listTab === "responded" ? <EyeIcon size={20} /> : <History size={20} />}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>
                              {listTab === "responded"
                                ? t("selfie_reminder.view_details") || t("selfie_reminder.action_history")
                                : t("selfie_reminder.action_history")}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                        {(listTab === "resolved" || listTab === "dayFinal") &&
                        canRevokeRow(row.original) ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                size="icon-sm"
                                variant="lightDanger"
                                onClick={() => setRevokeRow(row.original)}
                              >
                                <Undo2 size={20} />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>{t("attendance.approval_revoke_current_final")}</p>
                            </TooltipContent>
                          </Tooltip>
                        ) : null}
                      </>
                    ) : null}

                    {listTab === "missed" ? (
                      <>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="lightPrimary"
                              onClick={() => {
                                setReviewRow(row.original);
                                setReviewMode("history");
                              }}
                            >
                              <EyeIcon size={20} />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>{t("general_module.view") || t("common.view") || "View"}</p>
                          </TooltipContent>
                        </Tooltip>
                        {canActOnReminder(row.original) ? (
                          <>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon-sm"
                                  variant="lightSuccess"
                                  onClick={() => {
                                    setReviewRow(row.original);
                                    setReviewMode("accept");
                                  }}
                                >
                                  <Check size={20} />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>
                                  {t("general_module.approved") ||
                                    t("selfie_reminder.approve")}
                                </p>
                              </TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon-sm"
                                  variant="lightDanger"
                                  onClick={() => {
                                    setReviewRow(row.original);
                                    setReviewMode("reject");
                                  }}
                                >
                                  <X size={20} />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>
                                  {t("general_module.rejected") ||
                                    t("selfie_reminder.reject")}
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </TooltipProvider>
              ),
            } as ColumnDef<MissedSelfieRow>,
          ]
        : []),
    ],
    [
      t,
      lng,
      limit,
      currentPage,
      tz,
      webUser,
      companyId,
      listTab,
      canTakeSelfieActions,
      canRevokeSelfie,
      currentUserId,
      userType,
    ]
  );

  return (
    <>
      {!dayFinalActionsOnly ? (
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(
          [
            ["sent", t("selfie_reminder.tab_sent")],
            ["responded", t("selfie_reminder.tab_responded")],
            ["missed", t("selfie_reminder.tab_missed")],
            ["resolved", t("selfie_reminder.tab_resolved")],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={listTab === key ? "default" : "outline"}
            onClick={() => selectListTab(key)}
          >
            {label}
          </Button>
        ))}
        {canSend && !hideSendReminder ? (
          <Button size="sm" className="ms-auto" onClick={() => setSendOpen(true)}>
            <Camera className="mr-2 h-4 w-4" />
            {t("selfie_reminder.send_reminder")}
          </Button>
        ) : null}
      </div>
      ) : null}

      <DataTable
        columns={columns}
        data={data}
        totalCount={total}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil(total / limit) || 1}
        onPageChange={setCurrentPage}
        handleLimitChange={(l) => {
          setLimit(l);
          setCurrentPage(1);
        }}
        showCheckbox={false}
        showPagination={true}
        isLoading={isLoading}
        inlineHeaderFilters
        headerActions={
          total > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport(ExportFormat.EXCEL)}
                disabled={isDownloadingExcel}
              >
                <Download className="mr-2 h-4 w-4" />
                {isDownloadingExcel
                  ? t("common.downloading") || "Downloading..."
                  : t("common.export_excel") || "Export Excel"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport(ExportFormat.PDF)}
                disabled={isDownloadingPdf}
              >
                <Download className="mr-2 h-4 w-4" />
                {isDownloadingPdf
                  ? t("common.downloading") || "Downloading..."
                  : t("common.export_pdf") || "Export PDF"}
              </Button>
            </div>
          ) : null
        }
        headerFilters={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              placeholder={t("common.search")}
              value={searchInputValue}
              onChange={setSearchInputValue}
              onSearch={submitSearch}
              onClear={handleClearSearch}
              className="w-[260px] shrink-0"
            />
            {showSiteFilter ? (
              <Select
                value={siteFilter}
                onValueChange={(value) => {
                  setSiteFilter(value === " " || value === "all" ? "" : value.trim());
                  setCurrentPage(1);
                }}
                disabled={isSiteOptionsLoading}
              >
                <SelectTrigger
                  className="input-class text-muted h-10 w-[220px] shrink-0"
                  title={t("guard_module.select_site") || "Select Site Management"}
                >
                  <SelectValue
                    placeholder={t("guard_module.select_site") || "Select Site Management"}
                  />
                </SelectTrigger>
                <SelectContent
                  className="z-50"
                  showSearch={true}
                  searchPlaceholder={t("guard_module.search_site") || "Search site..."}
                >
                  <SelectGroup>
                    <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                    {siteOptions.map((site) => (
                      <SelectItem key={site._id} value={site._id}>
                        {site.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}
            {!lockedDateRange ? (
              <div className="w-[220px] shrink-0">
                <DatePickerRange
                  className="!px-0 w-full"
                  noMaxDate={false}
                  startDate={startDate}
                  endDate={endDate}
                  setStartDate={(d) => {
                    setStartDate(d);
                    setCurrentPage(1);
                  }}
                  setEndDate={(d) => {
                    setEndDate(d);
                    setCurrentPage(1);
                  }}
                  timezone={tz}
                />
              </div>
            ) : null}
          </div>
        }
      />

      <SendSelfieReminderModal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        onSent={() => {
          selectListTab("sent");
          refreshSelfiePendingCounts();
          refetch();
        }}
        t={t}
      />
      <ReviewSelfieReminderModal
        open={Boolean(reviewRow)}
        row={reviewRow}
        mode={reviewMode}
        onClose={() => setReviewRow(null)}
        onDone={() => {
          refreshSelfiePendingCounts();
          refetch();
        }}
        t={t}
      />
      <RevokePenaltyModal
        open={Boolean(revokeRow)}
        close={() => setRevokeRow(null)}
        t={t}
        isDayFinalAttendanceAction={Boolean(revokeRow?.isDayFinalAttendanceAction)}
        previousActionExists={Boolean(revokeRow?.hasPreviousDayFinalAction)}
        previousActionLabel={revokeRow?.previousDayFinalActionLabel}
        previousRejectionActionType={revokeRow?.previousDayFinalRejectionActionType}
        previousPenaltyAmount={revokeRow?.previousDayFinalPenaltyAmount}
        onSubmit={async (payload) => {
          if (!revokeRow?._id) return;
          await revokeSelfieMutation({
            reminderId: revokeRow._id,
            revokeReason: payload.revokeReason,
            attendanceAction: payload.attendanceAction,
          });
        }}
      />
      {previewSelfieUrl ? (
        <SelfiePreviewModal
          imageUrl={previewSelfieUrl}
          imageAlt={previewSelfieAlt}
          closeLabel={t("common.close")}
          onClose={() => {
            setPreviewSelfieUrl("");
            setPreviewSelfieAlt("");
          }}
        />
      ) : null}
    </>
  );
};

export default MissedSelfieList;
