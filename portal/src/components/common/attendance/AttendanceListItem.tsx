"use client";

import { ArrowDownLeft, ArrowUpRight, Edit, Eye, ImageIcon, MapPin, PenLine, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import moment from "moment-timezone";
import { formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import {
  EntityDetailLink,
  resolveCompanyIdForDetailLink,
  resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { isCompanyDateToday } from "@/lib/schedulingDateHelper";
import { formatMinutesAsHoursAndMinutes, localizeFormattedDateDigits } from "@/utils/numeralUtils";
import MapViewModal from "@/modals/LeaveMapViewModal";
import ManualEntryCreateModal from "@/modals/ManualEntryCreateModal";
import AttendanceUpdateModal from "@/modals/AttendanceUpdateModal";
import ManualAttendanceApprovalPromptModal, {
  ManualAttendanceApprovalRequestSummary,
} from "@/modals/ManualAttendanceApprovalPromptModal";
import Swal from "sweetalert2";
import { deleteAttendance } from "@/actions/attendanceAction";
import { cancelManualEntryRequest } from "@/actions/manualEntryAction";
import { useQueryClient } from "react-query";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  DailyAttendanceStatus,
  ManualEntryActionType,
  ManualEntryRequestStatus,
  ManualEntrySource,
  UserType,
} from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ATTENDANCE_LIST_GRID_CLASS } from "./attendanceListLayout";
import permissionProvider from "@/context/PermissionProvider";
import {
  canAddManualEntryForDay,
  canDeleteAttendanceSession,
  canEditAttendanceSession,
  canManualAttendanceUpsert,
  attendanceDayHasBlockingPendingManualEntry,
  attendanceDayHasPendingManualEntry,
  collectDayPendingReviewCount,
  collectPendingApprovalScopeCounts,
  collectUserActionablePendingApprovalRequests,
} from "@/helpers/attendanceManualApprovalHelper";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import {
  filterAttendancesForPendingManualEntry,
  formatPendingManualEntryCheckInOutDateTime,
  getPendingManualEntryRequests,
  pendingManualEntryHasSessionTimes,
} from "@/helpers/manualEntryShiftHelper";
import { buildManualEntryListHref } from "@/helpers/manualEntryActionUiHelper";
import { useParams, usePathname, useRouter } from "next/navigation";
import SelfiePreviewModal, { type SelfiePreviewDetail } from "./SelfiePreviewModal";

export interface AttendanceData {
  _id: string;
  date: string;
  status: number;
  autoAttendanceStatus: number;
  hasApprovalRejection?: boolean;
  approvalRejectionActionType?: number | null;
  dayFinalActionSource?: number | null;
  dayFinalActionAt?: string | null;
  dayFinalActionType?: number | null;
  dayFinalActionPenaltyAmount?: number | null;
  dayFinalActionApprovalType?: number | null;
  hasManualEntryAction?: boolean;
  manualEntryActionType?: number | null;
  manualEntryPenaltyAmount?: number | null;
  manualEntryAppliedByName?: string | null;
  manualEntryRequestedByName?: string | null;
  manualEntrySource?: number | null;
  pendingManualEntryRequest?: {
    _id: string;
    actionType: number;
    status: number;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    penaltyAmount?: number | null;
    reason?: string | null;
    requestedByName?: string | null;
  } | null;
  pendingManualEntryRequests?: Array<{
    _id: string;
    actionType: number;
    status: number;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    penaltyAmount?: number | null;
    reason?: string | null;
    requestedByName?: string | null;
  }>;
  effectiveMinutes: number;
  grossMinutes: number;
  guard: {
    _id: string;
    name: string;
    email: string;
    mobile: string;
    profileImage: string | null;
    userType?: number;
  };
  attendances: Array<{
    _id: string;
    checkIn: string;
    checkOut: string;
    autoCheckedOut: boolean;
    manualCheckIn: boolean;
    manualCheckOut: boolean;
    checkInLocation: {
      address: {
        fullAddress: string;
        country: string;
        state: string;
        city: string;
        street: string;
        zipCode: string;
      };
      countryId: string | null;
      stateId: string | null;
      cityId: string | null;
      location: {
        type: string;
        coordinates: number[];
      };
    };
    checkOutLocation: {
      address: {
        fullAddress: string;
        country: string;
        state: string;
        city: string;
        street: string;
        zipCode: string;
      };
      countryId: string | null;
      stateId: string | null;
      cityId: string | null;
      location: {
        type: string;
        coordinates: number[];
      };
    };
    selfieVerifications?: {
      imageUrl: string;
      latitude: number;
      longitude: number;
      capturedAt: string;
    };
    checkOutSelfieVerifications?: {
      imageUrl: string;
      latitude: number;
      longitude: number;
      capturedAt: string;
    };
    checkInApprovalStatus?: number | null;
    checkOutApprovalStatus?: number | null;
    checkInRejectionActionType?: number | null;
    checkOutRejectionActionType?: number | null;
    checkInPenaltyAmount?: number | null;
    checkOutPenaltyAmount?: number | null;
    checkInApprovalRequest?: {
      _id: string;
      type: number;
      status?: number;
      siteStatus?: number;
      companyStatus?: number;
      rejectionActionType?: number | null;
      penaltyAmount?: number | null;
      rejectionReason?: string | null;
      isManualEntry?: boolean;
      scheduledTime?: string;
      actualTime?: string;
    } | null;
    checkOutApprovalRequest?: {
      _id: string;
      type: number;
      status?: number;
      siteStatus?: number;
      companyStatus?: number;
      rejectionActionType?: number | null;
      penaltyAmount?: number | null;
      rejectionReason?: string | null;
      isManualEntry?: boolean;
      scheduledTime?: string;
      actualTime?: string;
    } | null;
    isCompanyDirectManualEntry?: boolean;
    manualEntryRequestedByName?: string | null;
    manualEntrySource?: number | null;
    manualCheckInByName?: string | null;
    manualCheckOutByName?: string | null;
  }>;
  schedule: {
    _id: string;
    siteId: string;
    fromDate: string;
    toDate: string;
  };
  site: {
    _id: string;
    name: string;
    address: any;
  };
  shifting: {
    shiftName: string;
    startTime: string;
    endTime: string;
  };
  selfieReminders?: Array<{
    _id: string;
    selfieImageUrl?: string;
    selfieUploadedAt?: string;
    sentAt?: string;
    status?: number;
    source?: number;
  }>;
  type?: number; // 1 for check-in, 2 for check-out
}

interface AttendanceListItemProps {
  attendanceData: AttendanceData;
  t: (key: string) => string;
  lng: string;
}

type SelfiePreviewMeta = {
  title?: string;
  badge?: string;
  details?: SelfiePreviewDetail[];
};

// Common Popover Content Component
interface AttendancePopoverContentProps {
  attendanceData: AttendanceData;
  t: (key: string) => string;
  onCreateAttendance: (data: AttendanceData) => void;
  onDelete: (data: any) => void;
  onEditCheckIn: (attendance: AttendanceData["attendances"][number]) => void;
  onEditCheckOut: (attendance: AttendanceData["attendances"][number]) => void;
  adminData: any;
  permissions: string[];
  attendanceTimezone: string;
  onViewSelfie: (imageUrl: string, meta?: SelfiePreviewMeta) => void;
  onCancelPendingManualEntry: (attendanceData: AttendanceData, requestId: string) => void;
  onReviewPendingApprovals: (attendanceData: AttendanceData) => void;
}

const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveImageUrl = (url?: string) => {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  // Absolute / data / blob URLs — use as-is
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  if (!BASE_IMAGE_URL) return trimmed;
  return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${trimmed.replace(/^\//, "")}`;
};

const SelfieImageButton: React.FC<{
  imageUrl?: string;
  title: string;
  badge?: string | number;
  meta?: SelfiePreviewMeta;
  onView: (imageUrl: string, meta?: SelfiePreviewMeta) => void;
}> = ({ imageUrl, title, badge, meta, onView }) => {
  if (!imageUrl) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="lightWarning"
          className="relative size-8 px-2"
          aria-label={title}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onView(resolveImageUrl(imageUrl), meta ?? { title });
          }}
        >
          <ImageIcon size={16} />
          {badge != null && badge !== "" && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-0.5 text-[10px] font-bold leading-none text-white">
              {badge}
            </span>
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className="z-[100] max-w-[240px] text-center">
        <p className="text-xs whitespace-pre-line">{title}</p>
      </TooltipContent>
    </Tooltip>
  );
};

const buildSelfieReminderMeta = (
  reminder: {
    selfieUploadedAt?: string;
    sentAt?: string;
    source?: number;
  },
  index: number,
  timezone: string,
  t: (key: string) => string
): SelfiePreviewMeta & { tooltip: string } => {
  const title = `${t("selfie_reminder.reminder_label")} #${index}`;
  const badge =
    reminder.source === 2
      ? t("selfie_reminder.source_manual")
      : reminder.source === 1
        ? t("selfie_reminder.source_scheduled")
        : undefined;
  const details: SelfiePreviewDetail[] = [];
  if (reminder.sentAt) {
    details.push({
      label: t("selfie_reminder.missed_selfie_sent_at"),
      value: formatDateInTimezone(reminder.sentAt, timezone, "HH:mm"),
    });
  }
  if (reminder.selfieUploadedAt) {
    details.push({
      label: t("selfie_reminder.uploaded_at"),
      value: formatDateInTimezone(reminder.selfieUploadedAt, timezone, "HH:mm"),
    });
  }
  const tooltip = [title, badge, ...details.map((d) => `${d.label}: ${d.value}`)]
    .filter(Boolean)
    .join("\n");
  return { title, badge, details, tooltip };
};

type RecordApprovalBadgeKey =
  | { kind: "pending"; approvalType: number; scope: "site" | "company" }
  | { kind: "penalty"; amount?: number | null }
  | { kind: "halfDay" }
  | { kind: "absent" };

function resolveDayLevelApprovalRejectionBadge(
  attendanceData: Pick<
    AttendanceData,
    | "hasApprovalRejection"
    | "approvalRejectionActionType"
    | "dayFinalActionType"
    | "dayFinalActionPenaltyAmount"
    | "attendances"
  >
): RecordApprovalBadgeKey | null {
  const actionType =
    attendanceData.dayFinalActionType ??
    (attendanceData.hasApprovalRejection
      ? attendanceData.approvalRejectionActionType
      : null);

  if (actionType == null) {
    return null;
  }

  if (actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
    let maxPenalty: number | null =
      attendanceData.dayFinalActionPenaltyAmount != null
        ? Number(attendanceData.dayFinalActionPenaltyAmount)
        : null;
    if (maxPenalty == null) {
      for (const attendance of attendanceData.attendances ?? []) {
        for (const amount of [attendance.checkInPenaltyAmount, attendance.checkOutPenaltyAmount]) {
          if (amount != null && (maxPenalty == null || amount > maxPenalty)) {
            maxPenalty = amount;
          }
        }
      }
    }
    return { kind: "penalty", amount: maxPenalty };
  }

  if (actionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
    return { kind: "halfDay" };
  }

  if (actionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
    return { kind: "absent" };
  }

  return null;
}

const AttendanceViewPopover: React.FC<{
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  pendingApprovalCount: number;
  children: React.ReactNode;
}> = ({ isOpen, onOpenChange, pendingApprovalCount, children }) => (
  <Popover open={isOpen} onOpenChange={onOpenChange}>
    <PopoverTrigger asChild>
      <Button className="relative p-0 h-7 w-7 shadow-none rounded-full bg-transparent border border-primary dark:border-white hover:bg-primary dark:hover:bg-white/20 group">
        <Eye className="h-4 w-4 text-primary dark:text-white group-hover:text-white" />
        {pendingApprovalCount > 0 && (
          <span
            className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-background"
            aria-label={`${pendingApprovalCount}`}
          >
            {pendingApprovalCount > 9 ? "9+" : pendingApprovalCount}
          </span>
        )}
      </Button>
    </PopoverTrigger>
    <PopoverContent className="w-[min(100vw-2rem,20rem)] overflow-hidden p-0 bg-white dark:bg-gray-600" align="end">
      {children}
    </PopoverContent>
  </Popover>
);

const AttendanceApprovalBadge = ({
  approvalStatus,
  rejectionActionType,
  penaltyAmount,
  approvalType,
  pendingScope,
  t,
}: {
  approvalStatus?: number | null;
  rejectionActionType?: number | null;
  penaltyAmount?: number | null;
  approvalType?: number | null;
  pendingScope?: "site" | "company";
  t: (key: string) => string;
}) => {
  if (approvalStatus === AttendanceApprovalStatus.PENDING) {
    const typeLabel = getAttendanceApprovalTypeLabel(t, approvalType);
    const labelKey =
      pendingScope === "company"
        ? "attendance.approval_badge_awaiting_company"
        : "attendance.approval_badge_pending_site";
    const badgeClass =
      pendingScope === "company"
        ? "shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-200 dark:border-slate-500/40"
        : "shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/40";

    return (
      <span className={badgeClass}>
        {t(labelKey).replace("{{type}}", typeLabel)}
      </span>
    );
  }

  if (approvalStatus !== AttendanceApprovalStatus.REJECTED) {
    return null;
  }

  if (rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-800 border border-red-200 dark:bg-red-900/40 dark:text-red-200 dark:border-red-500/40">
        {penaltyAmount
          ? `${t("attendance.approval_reject_penalty_deduction")} (KWD ${penaltyAmount})`
          : t("attendance.approval_reject_penalty_deduction")}
      </span>
    );
  }

  if (rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-500/40">
        {t("attendance.approval_reject_half_day_leave")}
      </span>
    );
  }

  if (rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-500/40">
        {t("attendance.approval_reject_full_day_absent")}
      </span>
    );
  }

  return null;
};

const renderRecordApprovalBadge = (
  badge: RecordApprovalBadgeKey,
  index: number | string,
  t: (key: string) => string
) => {
  if (badge.kind === "pending") {
    return (
      <AttendanceApprovalBadge
        key={`pending-${badge.scope}-${badge.approvalType}-${index}`}
        approvalStatus={AttendanceApprovalStatus.PENDING}
        approvalType={badge.approvalType}
        pendingScope={badge.scope}
        t={t}
      />
    );
  }

  if (badge.kind === "penalty") {
    return (
      <AttendanceApprovalBadge
        key={`penalty-${badge.amount ?? 0}-${index}`}
        approvalStatus={AttendanceApprovalStatus.REJECTED}
        rejectionActionType={AttendanceRejectionActionType.PENALTY_DEDUCTION}
        penaltyAmount={badge.amount}
        t={t}
      />
    );
  }

  if (badge.kind === "halfDay") {
    return (
      <AttendanceApprovalBadge
        key={`half-day-${index}`}
        approvalStatus={AttendanceApprovalStatus.REJECTED}
        rejectionActionType={AttendanceRejectionActionType.HALF_DAY_LEAVE}
        t={t}
      />
    );
  }

  return (
    <AttendanceApprovalBadge
      key={`absent-${index}`}
      approvalStatus={AttendanceApprovalStatus.REJECTED}
      rejectionActionType={AttendanceRejectionActionType.FULL_DAY_ABSENT}
      t={t}
    />
  );
};

/** 1 = approval rejection, 2 = selfie review (matches backend DayFinalActionSource). */
const DAY_FINAL_ACTION_SOURCE_APPROVAL = 1;
const DAY_FINAL_ACTION_SOURCE_SELFIE = 2;

function resolveDayFinalActionSourceLabel(
  attendanceData: AttendanceData,
  t: (key: string) => string
): string | null {
  if (attendanceData.hasManualEntryAction) {
    const actionType = attendanceData.manualEntryActionType;
    const hasManualBadge =
      actionType === ManualEntryActionType.PENALTY_DEDUCTION ||
      actionType === ManualEntryActionType.HALF_DAY ||
      actionType === ManualEntryActionType.ABSENT;
    return hasManualBadge ? t("attendance.day_final_action_source_manual") : null;
  }

  const hasFinal =
    attendanceData.dayFinalActionType != null ||
    (attendanceData.hasApprovalRejection &&
      attendanceData.approvalRejectionActionType != null);
  if (!hasFinal) return null;

  if (Number(attendanceData.dayFinalActionSource) === DAY_FINAL_ACTION_SOURCE_SELFIE) {
    return t("attendance.day_final_action_source_missed_selfie");
  }

  if (
    Number(attendanceData.dayFinalActionSource) === DAY_FINAL_ACTION_SOURCE_APPROVAL ||
    attendanceData.hasApprovalRejection
  ) {
    if (
      Number(attendanceData.dayFinalActionApprovalType) ===
      AttendanceApprovalType.EARLY_CHECK_OUT
    ) {
      return t("attendance.day_final_action_source_early_checkout");
    }
    return t("attendance.day_final_action_source_late_checkin");
  }

  return null;
}

const renderDayFinalActionChip = (
  attendanceData: AttendanceData,
  t: (key: string) => string
): React.ReactNode | null => {
  if (attendanceData.hasManualEntryAction) {
    const actionType = attendanceData.manualEntryActionType;
    const hasManualBadge =
      actionType === ManualEntryActionType.PENALTY_DEDUCTION ||
      actionType === ManualEntryActionType.HALF_DAY ||
      actionType === ManualEntryActionType.ABSENT;

    if (!hasManualBadge) return null;

    return (
      <AttendanceManualEntryBadge
        actionType={actionType}
        penaltyAmount={attendanceData.manualEntryPenaltyAmount}
        t={t}
      />
    );
  }

  const finalBadge = resolveDayLevelApprovalRejectionBadge(attendanceData);
  if (!finalBadge) return null;

  return renderRecordApprovalBadge(finalBadge, "final", t);
};

const BADGE_STATUSES = new Set([
  DailyAttendanceStatus.ABSENT,
  DailyAttendanceStatus.LEAVE,
  DailyAttendanceStatus.HOLIDAY,
  DailyAttendanceStatus.CMP_NOT_AVAILABLE,
]);

/** Prefer explicit day status; align with dashboard absent/on-leave counts. */
function resolveAttendanceBadgeStatus(
  data: AttendanceData,
  timezone?: string
): number | null {
  const { status, autoAttendanceStatus, attendances } = data;
  const hasSessions = (attendances?.length ?? 0) > 0;

  if (status === DailyAttendanceStatus.PRESENT) {
    return null;
  }
  if (status === DailyAttendanceStatus.ABSENT) {
    if (hasSessions) {
      return null;
    }
    return DailyAttendanceStatus.ABSENT;
  }
  if (status === DailyAttendanceStatus.LEAVE) {
    return DailyAttendanceStatus.LEAVE;
  }
  if (status === DailyAttendanceStatus.HOLIDAY) {
    return DailyAttendanceStatus.HOLIDAY;
  }
  if (
    status === DailyAttendanceStatus.CMP_NOT_AVAILABLE ||
    autoAttendanceStatus === DailyAttendanceStatus.CMP_NOT_AVAILABLE
  ) {
    return DailyAttendanceStatus.CMP_NOT_AVAILABLE;
  }
  if (status === DailyAttendanceStatus.SCHEDULED && !hasSessions) {
    const tz =
      timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
    const startTime = data.shifting?.startTime;
    const endTime = data.shifting?.endTime;
    const now = moment.tz(tz);
    const dayStart = moment.tz(data.date, tz).startOf("day");

    const parseClock = (value?: string) => {
      if (!value || !value.includes(":")) return null;
      const [hour, minute] = value.split(":").map(Number);
      if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
      return { hour, minute };
    };

    const end = parseClock(endTime);
    if (!end) {
      if (isCompanyDateToday(data.date, tz)) return null;
      return DailyAttendanceStatus.ABSENT;
    }

    const start = parseClock(startTime);
    const shiftEnd = dayStart.clone().hour(end.hour).minute(end.minute).second(0);
    const endsNextDay =
      !!start &&
      (end.hour < start.hour || (end.hour === start.hour && end.minute <= start.minute));
    if (endsNextDay) {
      shiftEnd.add(1, "day");
    }
    if (now.isSameOrAfter(shiftEnd)) {
      return DailyAttendanceStatus.ABSENT;
    }
    return null;
  }
  if (BADGE_STATUSES.has(autoAttendanceStatus) && status !== DailyAttendanceStatus.SCHEDULED) {
    return autoAttendanceStatus;
  }

  return null;
}

const AttendanceDayBadges = ({
  attendanceData,
  t,
}: {
  attendanceData: AttendanceData;
  userType?: number;
  t: (key: string) => string;
}) => {
  const chips: React.ReactNode[] = [];
  const finalActionChip = renderDayFinalActionChip(attendanceData, t);
  const finalActionSourceLabel = resolveDayFinalActionSourceLabel(attendanceData, t);
  if (finalActionChip) {
    chips.push(
      <span key="final-action" className="inline-flex max-w-full flex-col items-center gap-0.5">
        {finalActionChip}
        {finalActionSourceLabel ? (
          <span className="max-w-[140px] truncate text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
            {finalActionSourceLabel}
          </span>
        ) : null}
      </span>
    );
  }

  const manualPendingCount = getPendingManualEntryRequests(attendanceData).length;
  if (manualPendingCount > 0) {
    chips.push(
      <span
        key="manual-pending"
        className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/40"
      >
        {t("attendance.day_pending_manual_entry_count").replace(
          "{{count}}",
          String(manualPendingCount)
        )}
      </span>
    );
  }

  const { sitePending, companyAwaiting } = collectPendingApprovalScopeCounts(
    attendanceData.attendances
  );

  if (sitePending > 0) {
    chips.push(
      <span
        key="site-pending"
        className="max-w-full whitespace-normal break-words text-center text-[10px] font-semibold uppercase leading-tight px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/40"
      >
        {t("attendance.approval_badges_site_pending_count").replace(
          "{{count}}",
          String(sitePending)
        )}
      </span>
    );
  }

  if (companyAwaiting > 0) {
    chips.push(
      <span
        key="company-awaiting"
        className="max-w-full whitespace-normal break-words text-center text-[10px] font-semibold uppercase leading-tight px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-200 dark:border-slate-500/40"
      >
        {t("attendance.approval_badges_awaiting_company_count").replace(
          "{{count}}",
          String(companyAwaiting)
        )}
      </span>
    );
  }

  if (!chips.length) return null;

  return (
    <div className="mt-1 flex w-full max-w-full flex-wrap items-center justify-center gap-1 px-0.5">
      {chips}
    </div>
  );
};

const AttendanceDayManagePanel = ({
  attendanceData,
  manualPendingCount,
  approvalScopeCounts,
  actionableApprovalCount,
  onReviewApprovals,
  onOpenManualEntryList,
  t,
}: {
  attendanceData: AttendanceData;
  manualPendingCount: number;
  approvalScopeCounts: ReturnType<typeof collectPendingApprovalScopeCounts>;
  actionableApprovalCount: number;
  onReviewApprovals: () => void;
  onOpenManualEntryList: () => void;
  t: (key: string) => string;
}) => {
  const finalActionChip = renderDayFinalActionChip(attendanceData, t);
  const finalActionSourceLabel = resolveDayFinalActionSourceLabel(attendanceData, t);
  const hasPendingItems =
    manualPendingCount > 0 ||
    approvalScopeCounts.sitePending > 0 ||
    approvalScopeCounts.companyAwaiting > 0;

  if (!finalActionChip && !hasPendingItems && actionableApprovalCount === 0) {
    return null;
  }

  return (
    <div className="mx-2 mb-2 space-y-2 rounded-lg border border-border/70 bg-muted/10 p-3 dark:bg-muted/20">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {t("attendance.day_status_summary")}
      </p>

      {finalActionChip && (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              {t("attendance.day_final_action")}
            </span>
            {finalActionSourceLabel ? (
              <span className="text-[11px] text-muted-foreground/90">
                {finalActionSourceLabel}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-end gap-1">{finalActionChip}</div>
        </div>
      )}

      {manualPendingCount > 0 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-foreground">
            {t("attendance.day_pending_manual_entry_count").replace(
              "{{count}}",
              String(manualPendingCount)
            )}
          </span>
          <Button
            type="button"
            size="sm"
            variant="lightWarning"
            className="h-7 shrink-0 px-2 text-xs"
            onClick={onOpenManualEntryList}
          >
            {t("attendance.day_review_manual_entry")}
          </Button>
        </div>
      )}

      {approvalScopeCounts.sitePending > 0 && (
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/40">
            {t("attendance.approval_badges_site_pending_count").replace(
              "{{count}}",
              String(approvalScopeCounts.sitePending)
            )}
          </span>
        </div>
      )}

      {approvalScopeCounts.companyAwaiting > 0 && (
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-200 dark:border-slate-500/40">
            {t("attendance.approval_badges_awaiting_company_count").replace(
              "{{count}}",
              String(approvalScopeCounts.companyAwaiting)
            )}
          </span>
        </div>
      )}

      {actionableApprovalCount > 0 && (
        <Button
          type="button"
          size="sm"
          variant="lightWarning"
          className="h-8 w-full text-xs"
          onClick={onReviewApprovals}
        >
          {t("attendance.review_pending_approval")}
          {actionableApprovalCount > 1
            ? ` (${actionableApprovalCount})`
            : ""}
        </Button>
      )}
    </div>
  );
};

const AttendanceManualEntryBadge = ({
  actionType,
  penaltyAmount,
  t,
}: {
  actionType?: number | null;
  penaltyAmount?: number | null;
  t: (key: string) => string;
}) => {
  if (actionType === ManualEntryActionType.PENALTY_DEDUCTION) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-800 border border-red-200 dark:bg-red-900/40 dark:text-red-200 dark:border-red-500/40">
        {penaltyAmount
          ? `${t("attendance.approval_reject_penalty_deduction")} (KWD ${penaltyAmount})`
          : t("attendance.approval_reject_penalty_deduction")}
      </span>
    );
  }

  if (actionType === ManualEntryActionType.HALF_DAY) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-500/40">
        {t("attendance.manual_entry_half_day")}
      </span>
    );
  }

  if (actionType === ManualEntryActionType.ABSENT) {
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-500/40">
        {t("attendance.manual_entry_absent")}
      </span>
    );
  }

  return null;
};

const getPendingManualEntryBadgeLabel = (
  t: (key: string) => string,
  actionType?: number | null
): string => {
  if (actionType === ManualEntryActionType.DELETE_ATTENDANCE) {
    return t("attendance.manual_entry_badge_delete_pending");
  }
  if (actionType === ManualEntryActionType.EDIT_ATTENDANCE) {
    return t("attendance.manual_entry_badge_edit_pending");
  }
  if (actionType === ManualEntryActionType.ABSENT) {
    return t("attendance.manual_entry_badge_absent_pending");
  }
  if (actionType === ManualEntryActionType.HALF_DAY) {
    return t("attendance.manual_entry_badge_half_day_pending");
  }
  if (actionType === ManualEntryActionType.PENALTY_DEDUCTION) {
    return t("attendance.manual_entry_badge_penalty_pending");
  }
  return t("attendance.manual_entry_badge_pending");
};

function resolveManualEntryEnteredByName(
  input: {
    manualCheckIn?: boolean;
    manualCheckOut?: boolean;
    manualCheckInByName?: string | null;
    manualCheckOutByName?: string | null;
  },
  guardName?: string | null
): string | undefined {
  const normalizedGuardName = guardName?.trim().toLowerCase();
  const isGuardName = (name?: string) =>
    Boolean(name && normalizedGuardName && name.trim().toLowerCase() === normalizedGuardName);

  const checkInName = input.manualCheckIn ? input.manualCheckInByName?.trim() : undefined;
  const checkOutName = input.manualCheckOut ? input.manualCheckOutByName?.trim() : undefined;

  const candidates = [checkInName, checkOutName].filter(
    (name): name is string => Boolean(name) && !isGuardName(name)
  );

  return candidates[0];
}

function resolveSessionManualEntryEnteredByName(
  attendance: NonNullable<AttendanceData["attendances"]>[number],
  guardName?: string | null
): string | undefined {
  const requesterName = attendance.manualEntryRequestedByName?.trim();
  if (requesterName) return requesterName;

  return resolveManualEntryEnteredByName(attendance, guardName);
}

function resolveDayManualEntryEnteredByName(attendanceData: AttendanceData): string | undefined {
  if (attendanceData.manualEntrySource === ManualEntrySource.SITE_REQUEST) {
    const siteRequesterName = attendanceData.manualEntryRequestedByName?.trim();
    if (siteRequesterName) return siteRequesterName;
  }

  const appliedByName = attendanceData.manualEntryAppliedByName?.trim();
  if (appliedByName) return appliedByName;

  const pendingRequest = getPendingManualEntryRequests(attendanceData)[0];
  const pendingName = pendingRequest?.requestedByName?.trim();
  if (pendingName) return pendingName;

  const guardName = attendanceData.guard?.name;
  for (const attendance of attendanceData.attendances ?? []) {
    if (!attendance.manualCheckIn && !attendance.manualCheckOut) continue;
    const sessionName = resolveSessionManualEntryEnteredByName(attendance, guardName);
    if (sessionName) return sessionName;
  }

  return undefined;
}

function getPrimaryManualEntryName(name?: string): string | undefined {
  if (!name?.trim()) return undefined;
  return name.split("/")[0]?.trim() || undefined;
}

function getManualEntryActorBadgeLabel(name?: string): string {
  const primaryName = getPrimaryManualEntryName(name);
  if (!primaryName) return "?";

  const parts = primaryName.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].length <= 4 ? parts[0].toUpperCase() : parts[0].slice(0, 3).toUpperCase();
  }

  const firstInitial = parts[0].charAt(0).toUpperCase();
  const lastName = parts[parts.length - 1];
  return lastName.length <= 4
    ? `${firstInitial} ${lastName.toUpperCase()}`
    : `${firstInitial}${lastName.charAt(0).toUpperCase()}`;
}

const ManualEntryIndicator = ({
  t,
  enteredByName,
  className = "",
  showTooltip = true,
  useNativeTooltip = false,
}: {
  t: (key: string, options?: Record<string, unknown>) => string;
  enteredByName?: string | null;
  className?: string;
  showTooltip?: boolean;
  useNativeTooltip?: boolean;
}) => {
  const resolvedName = enteredByName?.trim() || undefined;
  const tooltipText = resolvedName
    ? t("attendance.manual_entry_entered_by", { name: resolvedName })
    : t("attendance.approval_manual_entry");
  const badgeLabel = getManualEntryActorBadgeLabel(resolvedName);
  const useNativeTitle = !resolvedName || (showTooltip && useNativeTooltip);

  const icon = (
    <span
      aria-label={tooltipText}
      {...(useNativeTitle ? { title: tooltipText } : {})}
      className={`relative inline-flex shrink-0 ${className}`}
    >
      <span className="inline-flex items-center justify-center rounded-full border border-amber-300/70 bg-amber-100/80 p-0.5 dark:border-amber-500/40 dark:bg-amber-950/40">
        <PenLine className="h-3 w-3 text-amber-700 dark:text-amber-300" />
      </span>
      {resolvedName && (
        <span className="absolute -bottom-2 -right-2 flex max-w-[52px] items-center justify-center rounded-full border border-amber-200 bg-amber-500 px-1 py-0.5 text-[7px] font-bold leading-none text-white shadow-sm dark:border-amber-400 dark:bg-amber-600">
          <span className="truncate">{badgeLabel}</span>
        </span>
      )}
    </span>
  );

  if (!resolvedName || !showTooltip) return icon;

  if (useNativeTooltip) return icon;

  return (
    <Tooltip disableHoverableContent>
      <TooltipTrigger asChild>{icon}</TooltipTrigger>
      <TooltipContent side="top" className="z-[100] max-w-[220px] text-center">
        {tooltipText}
      </TooltipContent>
    </Tooltip>
  );
};

const AttendancePopoverContent: React.FC<AttendancePopoverContentProps> = ({
  attendanceData,
  t,
  onCreateAttendance,
  onDelete,
  onEditCheckIn,
  onEditCheckOut,
  adminData,
  permissions,
  attendanceTimezone,
  onViewSelfie,
  onCancelPendingManualEntry,
  onReviewPendingApprovals,
}) => {
  const params = useParams() as { lng: string };
  const pathname = usePathname();
  const router = useRouter();
  const webUserMatch = pathname?.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
  const webUser = webUserMatch?.[2] ?? "";
  const companyId = resolveCompanyIdForDetailLink(adminData);

  const openManualEntryListForPending = () => {
    const href = buildManualEntryListHref(params.lng, webUser, {
      status: ManualEntryRequestStatus.PENDING,
    });
    router.push(href);
  };

  const canUpsert = canManualAttendanceUpsert(adminData.userType, permissions);
  const isToday = isCompanyDateToday(attendanceData.date, attendanceTimezone);
  const hasManualEntry = attendanceData.hasManualEntryAction === true;
  const hasPendingManualEntry = attendanceDayHasPendingManualEntry(attendanceData);
  const hasBlockingPendingManualEntry =
    attendanceDayHasBlockingPendingManualEntry(attendanceData);
  const dayActionOptions = {
    isToday,
    hasManualEntry,
    hasPendingManualEntry,
    hasBlockingPendingManualEntry,
  };
  const canAddManualEntry = canAddManualEntryForDay({
    canUpsert,
    attendances: attendanceData.attendances,
    isToday: dayActionOptions.isToday,
    userType: adminData.userType,
    hasPendingManualEntry,
    subjectUserType: attendanceData.guard?.userType,
  });
  // Site management: view-only (no cancel / add / edit / delete / approve)
  const canCancelPendingManualEntry = false;
  const pendingManualEntryRequests = getPendingManualEntryRequests(attendanceData);
  const actionablePendingApprovalRequests =
    adminData.userType === UserType.SITE_MANAGEMENT
      ? []
      : collectUserActionablePendingApprovalRequests(
          attendanceData.attendances,
          adminData.userType
        );
  const approvalScopeCounts = collectPendingApprovalScopeCounts(attendanceData.attendances);
  const visibleAttendances = filterAttendancesForPendingManualEntry(
    attendanceData.attendances,
    pendingManualEntryRequests,
    attendanceData.date,
    attendanceTimezone
  );

  return (
    <div className="w-[min(100vw-2rem,20rem)] overflow-hidden bg-white dark:bg-background p-0 rounded-lg">
      <div className="bg-gray-100 dark:bg-card p-2 rounded-t-lg space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <EntityDetailLink
              kind="site"
              name={attendanceData?.site?.name}
              entityId={resolveEntityId(attendanceData?.site)}
              lng={params.lng}
              webUser={webUser}
              companyId={companyId}
              className="text-sm font-semibold"
            />
            <EntityDetailLink
              kind="guard"
              name={attendanceData?.guard?.name}
              entityId={resolveEntityId(attendanceData?.guard)}
              lng={params.lng}
              webUser={webUser}
              companyId={companyId}
              className="text-sm"
              isPermission
            />
          </div>
          {canAddManualEntry && attendanceData?.schedule && (
            <Button
              size="sm"
              variant="lightPrimary"
              className="size-8 shrink-0 px-2"
              onClick={() => onCreateAttendance(attendanceData)}
            >
              <Plus size={16} />
            </Button>
          )}
        </div>
      </div>
      <AttendanceDayManagePanel
        attendanceData={attendanceData}
        manualPendingCount={pendingManualEntryRequests.length}
        approvalScopeCounts={approvalScopeCounts}
        actionableApprovalCount={actionablePendingApprovalRequests.length}
        onReviewApprovals={() => onReviewPendingApprovals(attendanceData)}
        onOpenManualEntryList={openManualEntryListForPending}
        t={t}
      />
      <div className="border-b border-gray-300 dark:border-gray-600 mb-2"></div>
      {pendingManualEntryRequests.map((pendingManualEntry) => (
        <div
          key={pendingManualEntry._id}
          role="button"
          tabIndex={0}
          title={t("attendance.manual_entry_open_list_filtered")}
          onClick={() => openManualEntryListForPending()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openManualEntryListForPending();
            }
          }}
          className="mx-2 mb-2 cursor-pointer rounded-lg border border-dashed border-amber-500/50 bg-amber-50/40 px-3 py-2 transition-colors hover:bg-amber-50/70 dark:bg-amber-950/20 dark:hover:bg-amber-950/30"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200">
              <ManualEntryIndicator
                t={t}
                useNativeTooltip
                enteredByName={
                  pendingManualEntry.requestedByName ??
                  resolveDayManualEntryEnteredByName(attendanceData)
                }
              />
              {getPendingManualEntryBadgeLabel(t, pendingManualEntry.actionType)}
            </p>
            {canCancelPendingManualEntry && pendingManualEntry._id && (
              <Button
                size="sm"
                variant="lightDanger"
                className="h-7 shrink-0 px-2 text-xs"
                onClick={(event) => {
                  event.stopPropagation();
                  onCancelPendingManualEntry(attendanceData, pendingManualEntry._id!);
                }}
              >
                {t("attendance.manual_entry_cancel_request")}
              </Button>
            )}
          </div>
          {pendingManualEntryHasSessionTimes(pendingManualEntry) ? (
            <>
              <p className="mb-2 text-xs text-amber-800/80 dark:text-amber-200/80">
                {t("attendance.manual_entry_pending_session_times")}
              </p>
              <div className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1">
                  <ArrowDownLeft className="h-4 w-4 text-green-400" />
                  <span className="text-sm">
                    {formatPendingManualEntryCheckInOutDateTime(
                      attendanceData.date,
                      pendingManualEntry.checkInTime,
                      attendanceTimezone
                    )}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <ArrowUpRight className="h-4 w-4 text-red-400" />
                  <span className="text-sm">
                    {formatPendingManualEntryCheckInOutDateTime(
                      attendanceData.date,
                      pendingManualEntry.checkOutTime,
                      attendanceTimezone
                    )}
                  </span>
                </span>
              </div>
            </>
          ) : (
            <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
              {t("attendance.manual_entry_pending_approval")}
            </p>
          )}
        </div>
      ))}
      {visibleAttendances.length > 0 ? (
        <ul className="mt-2 flex max-h-52 flex-col gap-2 overflow-y-auto overflow-x-hidden px-2 pb-2">
          {visibleAttendances.map((attendance) => {
            const canDelete = canDeleteAttendanceSession(attendance, {
              userType: adminData.userType,
              permissions,
              ...dayActionOptions,
            });
            const canEdit = canEditAttendanceSession(attendance, {
              userType: adminData.userType,
              permissions,
              ...dayActionOptions,
            });
            const canEditCheckOut =
              canEdit && (!attendance.autoCheckedOut || Boolean(attendance.checkOut));

            return (
              <li
                key={attendance._id}
                className="rounded-lg border border-border/60 bg-muted/10 p-2 dark:bg-muted/20"
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {(attendance.manualCheckIn || attendance.manualCheckOut) && (
                      <div className="flex items-center gap-1.5">
                        <ManualEntryIndicator
                          t={t}
                          className="shrink-0"
                          useNativeTooltip
                          enteredByName={
                            resolveSessionManualEntryEnteredByName(
                              attendance,
                              attendanceData.guard?.name
                            ) ?? resolveDayManualEntryEnteredByName(attendanceData)
                          }
                        />
                      </div>
                    )}
                    <div className="flex min-w-0 items-center gap-1.5">
                      <ArrowDownLeft className="h-4 w-4 shrink-0 text-green-400" />
                      <span className="min-w-0 flex-1 text-xs leading-snug break-words sm:text-sm">
                        {formatAttendanceCheckInOutDateTime(attendance.checkIn, attendanceTimezone)}
                      </span>
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="lightPrimary"
                          className="size-8 shrink-0 px-2"
                          onClick={() => onEditCheckIn(attendance)}
                        >
                          <Edit size={16} />
                        </Button>
                      )}
                      <SelfieImageButton
                        imageUrl={attendance.selfieVerifications?.imageUrl}
                        title={t("attendance.check_in")}
                        onView={onViewSelfie}
                      />
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-red-400" />
                      {attendance.autoCheckedOut ? (
                        <span className="min-w-0 flex-1 text-xs leading-snug break-words text-muted-foreground sm:text-sm">
                          {attendance.checkOut ? (
                            <>
                              <span className="block text-foreground">
                                {formatAttendanceCheckInOutDateTime(
                                  attendance.checkOut,
                                  attendanceTimezone
                                )}
                              </span>
                              <span className="block text-[11px] font-medium uppercase tracking-wide">
                                {t("attendance.auto_checkout")}
                              </span>
                            </>
                          ) : (
                            t("attendance.auto_checkout")
                          )}
                        </span>
                      ) : (
                        <span className="min-w-0 flex-1 text-xs leading-snug break-words sm:text-sm">
                          {attendance.checkOut
                            ? formatAttendanceCheckInOutDateTime(
                                attendance.checkOut,
                                attendanceTimezone
                              )
                            : t("attendance.missing")}
                        </span>
                      )}
                      {canEditCheckOut && (
                        <Button
                          size="sm"
                          variant="lightPrimary"
                          className="size-8 shrink-0 px-2"
                          onClick={() => onEditCheckOut(attendance)}
                        >
                          <Edit size={16} />
                        </Button>
                      )}
                      {!attendance.autoCheckedOut && (
                        <SelfieImageButton
                          imageUrl={attendance.checkOutSelfieVerifications?.imageUrl}
                          title={t("attendance.check_out")}
                          onView={onViewSelfie}
                        />
                      )}
                    </div>
                  </div>
                  {canDelete && (
                    <Button
                      size="sm"
                      variant="lightDanger"
                      className="size-8 shrink-0 px-2"
                      onClick={() => onDelete(attendance)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : pendingManualEntryRequests.length === 0 ? (
        <div className="text-center text-gray-500 text-sm py-4 px-2">
          {!attendanceData?.schedule ? t("attendance.schedule_not_found") : t("attendance.no_attendance_records")}
        </div>
      ) : null}
    </div>
  );
};

const AttendanceListItem: React.FC<AttendanceListItemProps> = ({ attendanceData, t, lng }) => {
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [openAttendanceModal, setOpenAttendanceModal] = useState(false);
  const [openAttendanceUpdateModal, setOpenAttendanceUpdateModal] = useState(false);
  const [editAttendanceData, setEditAttendanceData] = useState<AttendanceData | null>(null);
  const [updateAttendanceData, setUpdateAttendanceData] = useState<{
    _id: string;
    date: string;
    type: 1 | 2;
    checkIn?: string;
    checkOut?: string;
    guard?: AttendanceData["guard"];
    schedule?: AttendanceData["schedule"];
    site?: AttendanceData["site"];
    shifting?: AttendanceData["shifting"];
    hasManualEntryAction?: boolean;
    pendingManualEntryRequest?: AttendanceData["pendingManualEntryRequest"];
    pendingManualEntryRequests?: AttendanceData["pendingManualEntryRequests"];
  } | null>(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [selfiePreview, setSelfiePreview] = useState<{
    imageUrl: string;
    meta?: SelfiePreviewMeta;
  } | null>(null);
  const [approvalPromptOpen, setApprovalPromptOpen] = useState(false);
  const [approvalPromptSource, setApprovalPromptSource] =
    useState<"after_save" | "pending_review">("pending_review");
  const [manualApprovalRequests, setManualApprovalRequests] = useState<
    ManualAttendanceApprovalRequestSummary[]
  >([]);
  const queryClient = useQueryClient();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const params = useParams() as { lng: string };
  const pathname = usePathname();
  const webUserMatch = pathname?.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
  const webUser = webUserMatch?.[2] ?? "";
  const companyId = resolveCompanyIdForDetailLink(adminData);

  // Get status label and color
  const getStatusInfo = (status: number) => {
    const statusMap = {
      1: { label: t("attendance.status.present"), color: "bg-green-100 text-green-800 border-green-200" },
      2: { label: t("attendance.status.absent"), color: "bg-red-100 text-red-800 border-red-200" },
      3: { label: t("attendance.status.leave"), color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
      4: { label: t("attendance.status.holiday"), color: "bg-blue-100 text-blue-800 border-blue-200" },
      5: { label: t("attendance.status.week_off"), color: "bg-gray-200 text-gray-500 border-gray-300" },
      6: { label: t("attendance.status.scheduled"), color: "bg-purple-100 text-purple-800 border-purple-200" },
    };
    return (
      statusMap[status as keyof typeof statusMap] || {
        label: "UNKNOWN",
        color: "bg-gray-100 text-gray-800 border-gray-200",
      }
    );
  };

  const attendanceTimezone = adminData?.attendanceTimezone;
  const badgeStatus = resolveAttendanceBadgeStatus(attendanceData, attendanceTimezone);
  const statusInfo = badgeStatus != null ? getStatusInfo(badgeStatus) : null;
  const effectiveHours = formatMinutesAsHoursAndMinutes(attendanceData.effectiveMinutes, lng);
  const grossHours = formatMinutesAsHoursAndMinutes(attendanceData.grossMinutes, lng);
  const pendingApprovalCount =
    adminData?.userType === UserType.SITE_MANAGEMENT
      ? 0
      : collectDayPendingReviewCount(attendanceData, adminData?.userType);
  const handleCreateAttendanceData = (data: AttendanceData) => {
    setEditAttendanceData(data);
    setOpenAttendanceModal(true);
    setIsPopoverOpen(false);
  };

  const handleAttendanceModalClose = () => {
    setOpenAttendanceModal(false);
    setEditAttendanceData(null);
  };

  const handleAttendanceUpdateModalClose = () => {
    setOpenAttendanceUpdateModal(false);
    setUpdateAttendanceData(null);
  };

  const handleCheckInEditData = (
    attendance: AttendanceData["attendances"][number]
  ) => {
    setUpdateAttendanceData({
      ...attendance,
      type: 1,
      date: attendanceData.date,
      guard: attendanceData.guard,
      schedule: attendanceData.schedule,
      site: attendanceData.site,
      shifting: attendanceData.shifting,
      hasManualEntryAction: attendanceData.hasManualEntryAction,
      pendingManualEntryRequest: attendanceData.pendingManualEntryRequest,
      pendingManualEntryRequests: attendanceData.pendingManualEntryRequests,
    });
    setOpenAttendanceUpdateModal(true);
    setIsPopoverOpen(false);
  };

  const handleCheckOutEditData = (
    attendance: AttendanceData["attendances"][number]
  ) => {
    setUpdateAttendanceData({
      ...attendance,
      type: 2,
      date: attendanceData.date,
      guard: attendanceData.guard,
      schedule: attendanceData.schedule,
      site: attendanceData.site,
      shifting: attendanceData.shifting,
      hasManualEntryAction: attendanceData.hasManualEntryAction,
      pendingManualEntryRequest: attendanceData.pendingManualEntryRequest,
      pendingManualEntryRequests: attendanceData.pendingManualEntryRequests,
    });
    setOpenAttendanceUpdateModal(true);
    setIsPopoverOpen(false);
  };

  const handleReviewPendingApprovals = (data: AttendanceData) => {
    const requests = collectUserActionablePendingApprovalRequests(
      data.attendances,
      adminData?.userType
    );
    if (!requests.length) return;
    setApprovalPromptSource("pending_review");
    setManualApprovalRequests(requests);
    setApprovalPromptOpen(true);
    setIsPopoverOpen(false);
  };

  const handleApprovalPromptClose = () => {
    setApprovalPromptOpen(false);
    setManualApprovalRequests([]);
  };

  const handleCancelPendingManualEntry = async (data: AttendanceData, requestId: string) => {
    if (!requestId) return;

    setIsPopoverOpen(false);
    const confirmed = await Swal.fire({
      title: t("attendance.manual_entry_cancel_confirm_title"),
      text: t("attendance.manual_entry_cancel_confirm_text"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const response = await cancelManualEntryRequest(requestId);
          if (response.status == 2) {
            Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
            return false;
          }
          Swal.fire(
            t("common.success"),
            response.message || t("attendance.manual_entry_request_cancelled"),
            "success"
          );
          return true;
        } catch (error: any) {
          Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
          return false;
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });

    if (confirmed.isConfirmed) {
      queryClient.invalidateQueries(["attendance-list"]);
      queryClient.invalidateQueries(["manual-entry-list"]);
    }
  };

  const handleDelete = async (data: any) => {
    setIsPopoverOpen(false);
    const isSiteUser = adminData?.userType === UserType.SITE_MANAGEMENT;
    const confirmed = await Swal.fire({
      title: t("attendance.delete_confirm_title"),
      text: isSiteUser
        ? t("attendance.manual_entry_delete_session_confirm_text")
        : t("attendance.delete_confirm_text"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          const response = await deleteAttendance(data?._id);
          if (response.status == 2) {
            Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
            return false;
          } else {
            Swal.fire(t("common.success"), response.message || t("attendance.delete_success"), "success");
            return true;
          }
        } catch (error: any) {
          Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
          return false;
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });
    if (confirmed.isConfirmed) {
      queryClient.invalidateQueries(["attendance-list"]);
      queryClient.invalidateQueries(["manual-entry-list"]);
    }
  };

  const handleViewSelfie = (imageUrl: string, meta?: SelfiePreviewMeta) => {
    setSelfiePreview({ imageUrl, meta });
  };

  const uploadedSelfieReminders = (attendanceData.selfieReminders || []).filter(
    (r) => r.selfieImageUrl
  );
  const hasAttendanceSessions =
    !!attendanceData.attendances && attendanceData.attendances.length > 0;

  const renderAttendanceVisual = () => {
    const hasReminderImages = uploadedSelfieReminders.length > 0;
    if (!hasReminderImages && !hasAttendanceSessions) {
      return <span className="text-gray-400">-</span>;
    }

    return (
      <>
        {hasReminderImages && (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="lightWarning"
                className="relative size-8 px-2"
                title={`${t("selfie_reminder.all_reminders")} (${uploadedSelfieReminders.length})`}
                aria-label={`${t("selfie_reminder.all_reminders")} (${uploadedSelfieReminders.length})`}
              >
                <ImageIcon size={16} />
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-0.5 text-[10px] font-bold leading-none text-white">
                  {uploadedSelfieReminders.length}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="center"
              className="w-64 p-0 dark:bg-card"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="border-b border-border px-3 py-2">
                <p className="text-xs font-semibold text-foreground">
                  {t("selfie_reminder.all_reminders")} ({uploadedSelfieReminders.length})
                </p>
              </div>
              <ul className="max-h-56 overflow-y-auto py-1">
                {uploadedSelfieReminders.map((reminder, index) => {
                  const reminderMeta = buildSelfieReminderMeta(
                    reminder,
                    index + 1,
                    adminData?.attendanceTimezone ?? "",
                    t
                  );
                  return (
                    <li key={reminder._id}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-muted/60 dark:hover:bg-white/5"
                        onClick={() =>
                          handleViewSelfie(
                            resolveImageUrl(reminder.selfieImageUrl),
                            reminderMeta
                          )
                        }
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/20 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium text-foreground">
                            {reminderMeta.title}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {[reminderMeta.badge, ...(reminderMeta.details || []).map((d) => d.value)]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <ImageIcon size={14} className="shrink-0 text-amber-500" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </PopoverContent>
          </Popover>
        )}
        {hasAttendanceSessions && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="p-1 h-8 w-8 rounded-full hover:bg-blue-50 dark:hover:bg-white/10"
                title={t("guard_module.location")}
                aria-label={t("guard_module.location")}
                onClick={() => setIsMapModalOpen(true)}
              >
                <MapPin className="h-5 w-5 text-blue-500" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="z-[100]">
              <p className="text-xs">{t("guard_module.location")}</p>
            </TooltipContent>
          </Tooltip>
        )}
      </>
    );
  };

  return (
    <TooltipProvider delayDuration={200}>
      <>
      <div
        className={`body ${ATTENDANCE_LIST_GRID_CLASS} border-b border-border cursor-default text-sm font-medium relative bg-lightPrimary hover:bg-gray-50 dark:hover:bg-white/5`}
      >
        {/* Date */}
        <div className="min-w-0 px-3.5 py-3 flex items-center justify-start overflow-hidden">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-[13px] font-medium truncate">
              {localizeFormattedDateDigits(
                moment
                  .tz(attendanceData.date, adminData?.attendanceTimezone || moment.tz.guess())
                  .locale(moment.locale())
                  .format("MMM DD, ddd"),
                moment.locale()
              )}
            </span>
            {badgeStatus !== null && BADGE_STATUSES.has(badgeStatus) && statusInfo && (
              <span className={`shrink-0 px-2 py-[2px] rounded text-[11px] font-semibold border ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            )}
          </div>
        </div>

        {/* Guard Name */}
        <div className="min-w-0 px-3.5 py-3 flex items-center overflow-hidden">
          <EntityDetailLink
            kind="guard"
            name={attendanceData?.guard?.name}
            entityId={resolveEntityId(attendanceData?.guard)}
            lng={params.lng}
            webUser={webUser}
            companyId={companyId}
            className="text-[13px] font-medium"
            isPermission
          />
        </div>

        {/* Site Name */}
        <div className="min-w-0 px-3.5 py-3 flex items-center overflow-hidden">
          <EntityDetailLink
            kind="site"
            name={attendanceData?.site?.name}
            entityId={resolveEntityId(attendanceData?.site)}
            lng={params.lng}
            webUser={webUser}
            companyId={companyId}
            className="text-[13px] font-medium"
          />
        </div>

        {attendanceData?.autoAttendanceStatus === 5 ? (
          // Check if there are attendances available
          attendanceData.attendances && attendanceData.attendances.length > 0 ? (
            <>
              {/* Show map, effective, gross, and view button when attendances exist */}
              {/* Attendance Visual: reminder selfies + location map */}
              <div className="py-3 flex items-center justify-center gap-1 flex-wrap max-w-[160px] mx-auto">
                {renderAttendanceVisual()}
              </div>

              {/* Effective Hours */}
              <div className="min-w-0 px-2 py-3 flex flex-col items-center justify-center gap-0.5">
                <span className="text-[13px] font-medium">{effectiveHours}</span>
                <AttendanceDayBadges
                  attendanceData={attendanceData}
                  userType={adminData?.userType}
                  t={t}
                />
              </div>

              {/* Gross Hours */}
              <div className="px-3.5 py-3 flex items-center justify-center">
                <span className="text-[13px] font-medium">{grossHours}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="py-3 flex items-center justify-center">
                <AttendanceViewPopover
                  isOpen={isPopoverOpen}
                  onOpenChange={setIsPopoverOpen}
                  pendingApprovalCount={pendingApprovalCount}
                >
                  <AttendancePopoverContent
                    attendanceData={attendanceData}
                    t={t}
                    onCreateAttendance={handleCreateAttendanceData}
                    onDelete={handleDelete}
                    onEditCheckIn={handleCheckInEditData}
                    onEditCheckOut={handleCheckOutEditData}
                    adminData={adminData}
                    permissions={permissions}
                    attendanceTimezone={adminData?.attendanceTimezone ?? ""}
                    onViewSelfie={handleViewSelfie}
                    onCancelPendingManualEntry={handleCancelPendingManualEntry}
                    onReviewPendingApprovals={handleReviewPendingApprovals}
                  />
                </AttendanceViewPopover>
              </div>
            </>
          ) : (
            // Show "Full Day Off" when no attendances but still show view button
            <>
              <div className="col-span-3 flex items-center justify-center py-3">
                <span className="font-small">{t("attendance.full_day_off")}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="py-3 flex items-center justify-center">
                <AttendanceViewPopover
                  isOpen={isPopoverOpen}
                  onOpenChange={setIsPopoverOpen}
                  pendingApprovalCount={pendingApprovalCount}
                >
                  <AttendancePopoverContent
                    attendanceData={attendanceData}
                    t={t}
                    onCreateAttendance={handleCreateAttendanceData}
                    onDelete={handleDelete}
                    onEditCheckIn={handleCheckInEditData}
                    onEditCheckOut={handleCheckOutEditData}
                    adminData={adminData}
                    permissions={permissions}
                    attendanceTimezone={adminData?.attendanceTimezone ?? ""}
                    onViewSelfie={handleViewSelfie}
                    onCancelPendingManualEntry={handleCancelPendingManualEntry}
                    onReviewPendingApprovals={handleReviewPendingApprovals}
                  />
                </AttendanceViewPopover>
              </div>
            </>
          )
        ) : (
          <>
            {/* Attendance Visual: reminder selfies + location map */}
            <div className="py-3 flex items-center justify-center gap-1 flex-wrap max-w-[160px] mx-auto">
              {renderAttendanceVisual()}
            </div>

            {/* Effective Hours */}
            <div className="min-w-0 px-2 py-3 flex flex-col items-center justify-center gap-0.5">
              <span className="text-[13px] font-medium">{effectiveHours}</span>
              <AttendanceDayBadges
                attendanceData={attendanceData}
                userType={adminData?.userType}
                t={t}
              />
            </div>

            {/* Gross Hours */}
            <div className="px-3.5 py-3 flex items-center justify-center">
              <span className="text-[13px] font-medium">{grossHours}</span>
            </div>

            {/* Log Button */}
            <div className="py-3 flex items-center justify-center">
              <AttendanceViewPopover
                isOpen={isPopoverOpen}
                onOpenChange={setIsPopoverOpen}
                pendingApprovalCount={pendingApprovalCount}
              >
                <AttendancePopoverContent
                  attendanceData={attendanceData}
                  t={t}
                  onCreateAttendance={handleCreateAttendanceData}
                  onDelete={handleDelete}
                  onEditCheckIn={handleCheckInEditData}
                  onEditCheckOut={handleCheckOutEditData}
                  adminData={adminData}
                  permissions={permissions}
                  attendanceTimezone={adminData?.attendanceTimezone ?? ""}
                  onViewSelfie={handleViewSelfie}
                  onCancelPendingManualEntry={handleCancelPendingManualEntry}
                  onReviewPendingApprovals={handleReviewPendingApprovals}
                />
              </AttendanceViewPopover>
            </div>
          </>
        )}
      </div>

      {/* Map Modal */}
      {isMapModalOpen && (
        <MapViewModal
          attendances={attendanceData.attendances}
          guardName={attendanceData.guard.name}
          date={attendanceData.date}
          onClose={() => setIsMapModalOpen(false)}
          t={t}
        />
      )}

      {openAttendanceModal && (
        <ManualEntryCreateModal
          open={openAttendanceModal}
          close={handleAttendanceModalClose}
          editData={editAttendanceData}
          companyTimezone={adminData?.attendanceTimezone ?? ""}
          t={t}
          lng={lng}
        />
      )}

      {openAttendanceUpdateModal && (
        <AttendanceUpdateModal
          open={openAttendanceUpdateModal}
          close={handleAttendanceUpdateModalClose}
          editData={updateAttendanceData}
          companyTimezone={adminData?.attendanceTimezone ?? ""}
          t={t}
          lng={lng}
        />
      )}

      {selfiePreview && (
        <SelfiePreviewModal
          imageUrl={selfiePreview.imageUrl}
          title={
            selfiePreview.meta?.title ||
            attendanceData?.guard?.name ||
            t("common.view")
          }
          badge={selfiePreview.meta?.badge}
          details={selfiePreview.meta?.details}
          closeLabel={t("common.close")}
          onClose={() => setSelfiePreview(null)}
        />
      )}

      {approvalPromptOpen && (
        <ManualAttendanceApprovalPromptModal
          open={approvalPromptOpen}
          close={handleApprovalPromptClose}
          approvalRequests={manualApprovalRequests}
          promptSource={approvalPromptSource}
          userType={adminData?.userType}
          companyTimezone={adminData?.attendanceTimezone}
          t={t}
        />
      )}
      </>
    </TooltipProvider>
  );
};

export default AttendanceListItem;
