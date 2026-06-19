import { AttendanceApprovalStatus, ManualEntryActionType, ManualEntrySource, UserType } from "@/actions/clientCommon";
import type { AttendanceData } from "@/components/common/attendance/AttendanceListItem";
import { AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import { getEffectiveApprovalStatus, getApprovalActorStatus, canUserActOnApproval } from "@/helpers/attendanceApprovalStatusHelper";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import type { ManualAttendanceApprovalRequestSummary } from "@/modals/ManualAttendanceApprovalPromptModal";
import { getPendingManualEntryRequests } from "@/helpers/manualEntryShiftHelper";

type AttendanceSession = AttendanceData["attendances"][number];

export function isCompanyCreatedManualEntrySession(attendance: AttendanceSession): boolean {
  if (attendance.isCompanyDirectManualEntry) return true;
  if (attendance.manualEntrySource === ManualEntrySource.COMPANY_DIRECT) return true;
  return false;
}

type ApprovalRequestSummary = NonNullable<AttendanceSession["checkInApprovalRequest"]>;

function isApprovalRequestPending(request?: ApprovalRequestSummary | null): boolean {
  if (!request?._id) return false;

  const siteStatus = request.siteStatus ?? AttendanceApprovalStatus.PENDING;
  const companyStatus = request.companyStatus ?? AttendanceApprovalStatus.PENDING;

  return (
    getEffectiveApprovalStatus({
      siteStatus,
      companyStatus,
      status: request.status,
    }) === AttendanceApprovalStatus.PENDING
  );
}

export function attendanceSessionHasPendingApproval(attendance: AttendanceSession): boolean {
  if (
    attendance.checkInApprovalStatus === AttendanceApprovalStatus.PENDING ||
    attendance.checkOutApprovalStatus === AttendanceApprovalStatus.PENDING
  ) {
    return true;
  }

  return (
    isApprovalRequestPending(attendance.checkInApprovalRequest) ||
    isApprovalRequestPending(attendance.checkOutApprovalRequest)
  );
}

export function hasPendingAttendanceApproval(
  attendances?: AttendanceData["attendances"]
): boolean {
  if (!attendances?.length) return false;

  return attendances.some((attendance) => attendanceSessionHasPendingApproval(attendance));
}

export function attendanceDayHasPendingManualEntry(
  attendanceData?: Pick<
    AttendanceData,
    "pendingManualEntryRequest" | "pendingManualEntryRequests"
  > | null
): boolean {
  return getPendingManualEntryRequests(attendanceData).length > 0;
}

export function canAddManualEntryForDay(options: {
  canUpsert: boolean;
  attendances?: AttendanceData["attendances"];
  isToday: boolean;
  userType?: number;
  hasPendingManualEntry?: boolean;
}): boolean {
  const { canUpsert, attendances, isToday, userType, hasPendingManualEntry } = options;

  if (!canUpsert) return false;
  if (isToday) return false;
  if (hasPendingAttendanceApproval(attendances)) return false;
  if (
    hasPendingManualEntry &&
    (userType === UserType.COMPANY || userType === UserType.SUPERVISOR)
  ) {
    return false;
  }

  return true;
}

export function attendanceDayHasBlockingPendingManualEntry(
  attendanceData?: Pick<
    AttendanceData,
    "pendingManualEntryRequest" | "pendingManualEntryRequests"
  > | null
): boolean {
  return getPendingManualEntryRequests(attendanceData).some(
    (request) => request.actionType !== ManualEntryActionType.DELETE_ATTENDANCE
  );
}

export function canDeleteAttendanceSession(
  attendance: AttendanceSession,
  options: {
    userType?: number;
    permissions: string[];
    isToday: boolean;
    hasPendingManualEntry?: boolean;
    hasBlockingPendingManualEntry?: boolean;
  }
): boolean {
  const {
    userType,
    permissions,
    isToday,
    hasPendingManualEntry,
    hasBlockingPendingManualEntry,
  } = options;

  const hasDeleteRole =
    userType === UserType.COMPANY ||
    userType === UserType.SITES ||
    (userType === UserType.SUPERVISOR && permissions.includes("attendance_delete"));

  if (!hasDeleteRole) return false;
  if (isToday) return false;
  if (userType === UserType.SITES && isCompanyCreatedManualEntrySession(attendance)) return false;
  if (
    hasBlockingPendingManualEntry ??
    (hasPendingManualEntry === true)
  ) {
    return false;
  }
  if (attendanceSessionHasPendingApproval(attendance)) return false;

  return true;
}

export function canManualAttendanceUpsert(
  userType?: number,
  permissions: string[] = []
): boolean {
  if (userType === UserType.COMPANY || userType === UserType.SITES) {
    return true;
  }
  if (userType === UserType.SUPERVISOR) {
    return permissions.includes("attendance_upsert_manual");
  }
  return false;
}

function mapApprovalRequest(
  request: NonNullable<AttendanceSession["checkInApprovalRequest"]>
): ManualAttendanceApprovalRequestSummary {
  const { siteStatus, companyStatus } = getApprovalActorStatus(request);
  const row = {
    siteStatus,
    companyStatus,
    status: request.status,
    effectiveStatus: request.status,
  };

  return {
    _id: String(request._id),
    type: request.type,
    status: request.status,
    siteStatus,
    companyStatus,
    effectiveStatus: getEffectiveApprovalStatus(row),
    isManualEntry: request.isManualEntry ?? false,
  };
}

function collectAttendanceApprovalRequests(
  attendances?: AttendanceData["attendances"]
): ManualAttendanceApprovalRequestSummary[] {
  if (!attendances?.length) return [];

  const seen = new Set<string>();
  const requests: ManualAttendanceApprovalRequestSummary[] = [];

  for (const attendance of attendances) {
    for (const request of [
      attendance.checkInApprovalRequest,
      attendance.checkOutApprovalRequest,
    ]) {
      if (!request?._id) continue;

      const id = String(request._id);
      if (seen.has(id)) continue;

      seen.add(id);
      requests.push(mapApprovalRequest(request));
    }
  }

  return requests;
}

export function normalizeManualApprovalRequests(
  requests: Array<Partial<ManualAttendanceApprovalRequestSummary> & { _id: unknown }>
): ManualAttendanceApprovalRequestSummary[] {
  return requests.map((request) => {
    const siteStatus = request.siteStatus ?? AttendanceApprovalStatus.PENDING;
    const companyStatus = request.companyStatus ?? AttendanceApprovalStatus.PENDING;
    const row = {
      siteStatus,
      companyStatus,
      status: request.status ?? AttendanceApprovalStatus.PENDING,
      effectiveStatus: request.effectiveStatus,
    };

    return {
      _id: String(request._id),
      type: request.type ?? 1,
      status: request.status ?? AttendanceApprovalStatus.PENDING,
      siteStatus,
      companyStatus,
      effectiveStatus: getEffectiveApprovalStatus(row),
      minutesDeviation: request.minutesDeviation,
      graceMinutes: request.graceMinutes,
      isManualEntry: request.isManualEntry ?? true,
    };
  });
}

export function collectPendingApprovalRequests(
  attendances?: AttendanceData["attendances"]
): ManualAttendanceApprovalRequestSummary[] {
  return collectAttendanceApprovalRequests(attendances).filter(
    (request) => request.effectiveStatus === AttendanceApprovalStatus.PENDING
  );
}

export function isUserPendingApprovalActor(
  request: ManualAttendanceApprovalRequestSummary,
  userType?: number
): boolean {
  return canUserActOnApproval(request as AttendanceApprovalPayload, userType);
}

export function collectUserActionablePendingApprovalRequests(
  attendances?: AttendanceData["attendances"],
  userType?: number
): ManualAttendanceApprovalRequestSummary[] {
  return collectAttendanceApprovalRequests(attendances).filter((request) =>
    isUserPendingApprovalActor(request, userType)
  );
}

export function getApprovalTypeLabel(t: (key: string) => string, type: number): string {
  return getAttendanceApprovalTypeLabel(t, type);
}

export function getManualApprovalEntryMessage(t: (key: string) => string, type: number): string {
  const typeLabel = getApprovalTypeLabel(t, type);
  return t("attendance.manual_approval_entry_message").replace("{{type}}", typeLabel);
}
