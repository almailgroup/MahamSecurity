"use client";

import { ArrowDownLeft, ArrowUpRight, Eye, ImageIcon, MapPin, PenLine, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import moment from "moment-timezone";
import { formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import { isCompanyDateToday } from "@/lib/schedulingDateHelper";
import { formatMinutesAsHoursAndMinutes, localizeFormattedDateDigits } from "@/utils/numeralUtils";
import MapViewModal from "@/modals/LeaveMapViewModal";
import ManualEntryCreateModal from "@/modals/ManualEntryCreateModal";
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
  ManualEntryActionType,
  ManualEntryRequestStatus,
  ManualEntrySource,
  UserType,
} from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import {
  canAddManualEntryForDay,
  canDeleteAttendanceSession,
  canManualAttendanceUpsert,
  attendanceDayHasBlockingPendingManualEntry,
  attendanceDayHasPendingManualEntry,
  collectUserActionablePendingApprovalRequests,
} from "@/helpers/attendanceManualApprovalHelper";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import { getEffectiveApprovalStatus } from "@/helpers/attendanceApprovalStatusHelper";
import {
  filterAttendancesForPendingManualEntry,
  formatPendingManualEntryCheckInOutDateTime,
  getLatestPendingManualEntryActionType,
  getPendingManualEntryRequests,
  pendingManualEntryHasSessionTimes,
} from "@/helpers/manualEntryShiftHelper";
import { buildManualEntryListHref } from "@/helpers/manualEntryActionUiHelper";
import { useParams, usePathname } from "next/navigation";
import SelfiePreviewModal from "./SelfiePreviewModal";

export interface AttendanceData {
  _id: string;
  date: string;
  status: number;
  autoAttendanceStatus: number;
  hasApprovalRejection?: boolean;
  approvalRejectionActionType?: number | null;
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
      status: number;
      siteStatus?: number;
      companyStatus?: number;
      isManualEntry?: boolean;
    } | null;
    checkOutApprovalRequest?: {
      _id: string;
      type: number;
      status: number;
      siteStatus?: number;
      companyStatus?: number;
      isManualEntry?: boolean;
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
  type?: number; // 1 for check-in, 2 for check-out
}

interface AttendanceListItemProps {
  attendanceData: AttendanceData;
  t: (key: string) => string;
  lng: string;
}

// Common Popover Content Component
interface AttendancePopoverContentProps {
  attendanceData: AttendanceData;
  t: (key: string) => string;
  onCreateAttendance: (data: AttendanceData) => void;
  onDelete: (data: any) => void;
  adminData: any;
  permissions: string[];
  attendanceTimezone: string;
  onViewSelfie: (imageUrl: string) => void;
  onCancelPendingManualEntry: (attendanceData: AttendanceData, requestId: string) => void;
  onReviewPendingApprovals: (attendanceData: AttendanceData) => void;
}

const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveImageUrl = (url?: string) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (!BASE_IMAGE_URL) return url;
  return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
};

const SelfieImageButton: React.FC<{
  imageUrl?: string;
  title: string;
  onView: (imageUrl: string) => void;
}> = ({ imageUrl, title, onView }) => {
  if (!imageUrl) return null;
  return (
    <Button
      type="button"
      size="sm"
      variant="lightWarning"
      className="size-8 px-2"
      title={title}
      onClick={() => onView(resolveImageUrl(imageUrl))}
    >
      <ImageIcon size={16} />
    </Button>
  );
};

type RecordApprovalBadgeKey =
  | { kind: "pending"; approvalType: number }
  | { kind: "penalty"; amount?: number | null }
  | { kind: "halfDay" }
  | { kind: "absent" };

const collectRecordApprovalBadges = (
  attendances: AttendanceData["attendances"] | undefined
): RecordApprovalBadgeKey[] => {
  if (!attendances?.length) return [];

  const seen = new Set<string>();
  const badges: RecordApprovalBadgeKey[] = [];

  const add = (badge: RecordApprovalBadgeKey) => {
    if (badge.kind === "penalty") {
      const existingIndex = badges.findIndex((b) => b.kind === "penalty");
      if (existingIndex >= 0) {
        const existing = badges[existingIndex];
        if (existing.kind === "penalty") {
          const prev = existing.amount ?? 0;
          const next = badge.amount ?? 0;
          existing.amount = Math.max(prev, next) || prev || next || null;
        }
        return;
      }
      seen.add("penalty");
      badges.push(badge);
      return;
    }

    const key = badge.kind;
    if (seen.has(key)) return;
    seen.add(key);
    badges.push(badge);
  };

  for (const attendance of attendances) {
    const sides = [
      {
        request: attendance.checkInApprovalRequest,
        sessionStatus: attendance.checkInApprovalStatus,
        rejectionActionType: attendance.checkInRejectionActionType,
        penaltyAmount: attendance.checkInPenaltyAmount,
        approvalType: attendance.checkInApprovalRequest?.type,
      },
      {
        request: attendance.checkOutApprovalRequest,
        sessionStatus: attendance.checkOutApprovalStatus,
        rejectionActionType: attendance.checkOutRejectionActionType,
        penaltyAmount: attendance.checkOutPenaltyAmount,
        approvalType: attendance.checkOutApprovalRequest?.type,
      },
    ];

    for (const side of sides) {
      const effectiveStatus =
        side.request != null
          ? getEffectiveApprovalStatus(side.request)
          : side.sessionStatus;

      if (effectiveStatus === AttendanceApprovalStatus.PENDING) {
        const approvalType = side.approvalType ?? AttendanceApprovalType.LATE_CHECK_IN;
        const pendingKey = `pending-${approvalType}`;
        if (seen.has(pendingKey)) continue;
        seen.add(pendingKey);
        badges.push({ kind: "pending", approvalType });
        continue;
      }

      if (effectiveStatus !== AttendanceApprovalStatus.REJECTED) continue;

      if (side.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
        add({ kind: "penalty", amount: side.penaltyAmount });
      } else if (side.rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
        add({ kind: "halfDay" });
      } else if (side.rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
        add({ kind: "absent" });
      }
    }
  }

  const order: Record<RecordApprovalBadgeKey["kind"], number> = {
    pending: 0,
    penalty: 1,
    halfDay: 2,
    absent: 3,
  };

  return badges.sort((a, b) => order[a.kind] - order[b.kind]);
};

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
  t,
}: {
  approvalStatus?: number | null;
  rejectionActionType?: number | null;
  penaltyAmount?: number | null;
  approvalType?: number | null;
  t: (key: string) => string;
}) => {
  if (approvalStatus === AttendanceApprovalStatus.PENDING) {
    const typeLabel = getAttendanceApprovalTypeLabel(t, approvalType);
    return (
      <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/40">
        {t("attendance.approval_badge_pending").replace("{{type}}", typeLabel)}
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
          ? `${t("attendance.approval_reject_penalty_deduction")} (₹${penaltyAmount})`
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
          ? `${t("attendance.approval_reject_penalty_deduction")} (₹${penaltyAmount})`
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

const AttendanceDayBadges = ({
  attendanceData,
  t,
}: {
  attendanceData: AttendanceData;
  t: (key: string) => string;
}) => {
  const latestPendingActionType = getLatestPendingManualEntryActionType(attendanceData);
  if (latestPendingActionType != null) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-1 mt-1">
        <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/40">
          {getPendingManualEntryBadgeLabel(t, latestPendingActionType)}
        </span>
      </div>
    );
  }

  if (attendanceData.hasManualEntryAction) {
    const actionType = attendanceData.manualEntryActionType;
    const hasManualBadge =
      actionType === ManualEntryActionType.PENALTY_DEDUCTION ||
      actionType === ManualEntryActionType.HALF_DAY ||
      actionType === ManualEntryActionType.ABSENT;

    if (!hasManualBadge) return null;

    return (
      <div className="flex flex-wrap items-center justify-center gap-1 mt-1">
        <AttendanceManualEntryBadge
          actionType={actionType}
          penaltyAmount={attendanceData.manualEntryPenaltyAmount}
          t={t}
        />
      </div>
    );
  }

  return <AttendanceRecordApprovalBadges attendances={attendanceData.attendances} t={t} />;
};

const AttendanceRecordApprovalBadges = ({
  attendances,
  t,
}: {
  attendances?: AttendanceData["attendances"];
  t: (key: string) => string;
}) => {
  const badges = collectRecordApprovalBadges(attendances);
  if (!badges.length) return null;

  return (
    <div className="flex flex-wrap items-center justify-center gap-1 mt-1">
      {badges.map((badge, index) => {
        if (badge.kind === "pending") {
          return (
            <AttendanceApprovalBadge
              key={`pending-${badge.approvalType}-${index}`}
              approvalStatus={AttendanceApprovalStatus.PENDING}
              approvalType={badge.approvalType}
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

        if (badge.kind === "absent") {
          return (
            <AttendanceApprovalBadge
              key={`absent-${index}`}
              approvalStatus={AttendanceApprovalStatus.REJECTED}
              rejectionActionType={AttendanceRejectionActionType.FULL_DAY_ABSENT}
              t={t}
            />
          );
        }

        return null;
      })}
    </div>
  );
};

const AttendancePopoverContent: React.FC<AttendancePopoverContentProps> = ({
  attendanceData,
  t,
  onCreateAttendance,
  onDelete,
  adminData,
  permissions,
  attendanceTimezone,
  onViewSelfie,
  onCancelPendingManualEntry,
  onReviewPendingApprovals,
}) => {
  const params = useParams() as { lng: string };
  const pathname = usePathname();
  const webUserMatch = pathname?.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
  const webUser = webUserMatch?.[2] ?? "";

  const openManualEntryListForPending = () => {
    const href = buildManualEntryListHref(params.lng, webUser, {
      status: ManualEntryRequestStatus.PENDING,
    });
    window.open(href, "_blank", "noopener,noreferrer");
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
  });
  const pendingManualEntryRequests = getPendingManualEntryRequests(attendanceData);
  const canCancelPendingManualEntry = adminData.userType === UserType.SITES;
  const actionablePendingApprovalRequests = collectUserActionablePendingApprovalRequests(
    attendanceData.attendances,
    adminData.userType
  );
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
            <p className="text-sm font-semibold truncate">{attendanceData?.site?.name}</p>
            <p className="text-sm truncate">{attendanceData?.guard?.name}</p>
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
        {actionablePendingApprovalRequests.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="lightWarning"
            className="h-8 w-full text-xs"
            onClick={() => onReviewPendingApprovals(attendanceData)}
          >
            {t("attendance.review_pending_approval")}
          </Button>
        )}
      </div>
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
                      <SelfieImageButton
                        imageUrl={attendance.selfieVerifications?.imageUrl}
                        title={t("attendance.check_in")}
                        onView={onViewSelfie}
                      />
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-red-400" />
                      {attendance.autoCheckedOut ? (
                        <span className="min-w-0 flex-1 text-xs text-muted-foreground sm:text-sm">
                          {t("attendance.missing")}
                        </span>
                      ) : (
                        <span className="min-w-0 flex-1 text-xs leading-snug break-words sm:text-sm">
                          {attendance.checkOut
                            ? formatAttendanceCheckInOutDateTime(
                                attendance.checkOut,
                                attendanceTimezone
                              )
                            : "--"}
                        </span>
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
  const [editAttendanceData, setEditAttendanceData] = useState<AttendanceData | null>(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [selfieModalImage, setSelfieModalImage] = useState("");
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

  const statusInfo = getStatusInfo(attendanceData.autoAttendanceStatus);
  const effectiveHours = formatMinutesAsHoursAndMinutes(attendanceData.effectiveMinutes, lng);
  const grossHours = formatMinutesAsHoursAndMinutes(attendanceData.grossMinutes, lng);
  const pendingApprovalCount = collectUserActionablePendingApprovalRequests(
    attendanceData.attendances,
    adminData?.userType
  ).length;
  const handleCreateAttendanceData = (data: AttendanceData) => {
    setEditAttendanceData(data);
    setOpenAttendanceModal(true);
    setIsPopoverOpen(false);
  };

  const handleAttendanceModalClose = () => {
    setOpenAttendanceModal(false);
    setEditAttendanceData(null);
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
    const isSiteUser = adminData?.userType === UserType.SITES;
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

  const handleViewSelfie = (imageUrl: string) => {
    setSelfieModalImage(imageUrl);
  };

  return (
    <TooltipProvider delayDuration={200}>
      <>
      <div
        className={`body w-full flex border-b border-border cursor-default text-sm font-medium relative bg-lightPrimary hover:bg-gray-50"
          }`}
      >
        {/* Date */}
        <div className="max-w-[24%] min-w-[20%] px-4 py-3 flex items-center justify-start">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium">
              {localizeFormattedDateDigits(
                moment
                  .tz(attendanceData.date, adminData?.attendanceTimezone || moment.tz.guess())
                  .locale(moment.locale())
                  .format("MMM DD, ddd"),
                moment.locale()
              )}
            </span>
            {[2, 3, 4, 5].includes(attendanceData?.autoAttendanceStatus) && (
              <span className={`px-2 py-[2px] rounded text-[11px] font-semibold border ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            )}
          </div>
        </div>

        {/* Guard Name */}
        <div className="min-w-[15%] px-3.5 py-3 flex items-center">
          <div className="flex flex-col">
            <span className="text-[13px] font-medium truncate">{attendanceData?.guard?.name ?? "-"}</span>
          </div>
        </div>

        {/* Site Name */}
        <div className="min-w-[15%] px-3.5 py-3 flex items-center">
          <div className="flex flex-col">
            <span className="text-[13px] font-medium truncate">{attendanceData?.site?.name ?? "-"}</span>
          </div>
        </div>

        {attendanceData?.autoAttendanceStatus === 5 ? (
          // Check if there are attendances available
          attendanceData.attendances && attendanceData.attendances.length > 0 ? (
            <>
              {/* Show map, effective, gross, and view button when attendances exist */}
              {/* Attendance Visual */}
              <div className="w-[8%] py-3 flex items-center justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-1 h-8 w-8 rounded-full hover:bg-blue-50"
                  onClick={() => setIsMapModalOpen(true)}
                >
                  <MapPin className="h-5 w-5 text-blue-500" />
                </Button>
              </div>

              {/* Effective Hours */}
              <div className="w-[18%] px-3.5 py-3 flex flex-col items-center justify-center">
                <span className="text-[13px] font-medium">{effectiveHours}</span>
                <AttendanceDayBadges attendanceData={attendanceData} t={t} />
              </div>

              {/* Gross Hours */}
              <div className="w-[17%] px-3.5 py-3 flex items-center justify-center">
                <span className="text-[13px] font-medium">{grossHours}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="w-[8%] py-3 flex items-center justify-center">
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
              <div className="w-[44%] flex items-center justify-center py-3 col-span-2">
                <span className="font-small">{t("attendance.full_day_off")}</span>
              </div>

              {/* View Button - Always show for autoAttendanceStatus === 5 */}
              <div className="w-[8%] py-3 flex items-center justify-center">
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
            {/* Original logic for other statuses */}
            {/* Attendance Visual */}
            <div className="w-[8%] py-3 flex items-center justify-center">
              {attendanceData.attendances && attendanceData.attendances.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-1 h-8 w-8 rounded-full hover:bg-blue-50"
                  onClick={() => setIsMapModalOpen(true)}
                >
                  <MapPin className="h-5 w-5 text-blue-500" />
                </Button>
              ) : (
                <span className="text-gray-400">-</span>
              )}
            </div>

            {/* Effective Hours */}
            <div className="w-[18%] px-3.5 py-3 flex flex-col items-center justify-center">
              <span className="text-[13px] font-medium">{effectiveHours}</span>
              <AttendanceDayBadges attendanceData={attendanceData} t={t} />
            </div>

            {/* Gross Hours */}
            <div className="w-[17%] px-3.5 py-3 flex items-center justify-center">
              <span className="text-[13px] font-medium">{grossHours}</span>
            </div>

            {/* Log Button */}
            <div className="w-[8%] py-3 flex items-center justify-center">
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

      {selfieModalImage && (
        <SelfiePreviewModal
          imageUrl={selfieModalImage}
          imageAlt={attendanceData?.guard?.name || t("common.view")}
          closeLabel={t("common.close")}
          onClose={() => setSelfieModalImage("")}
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
