import { AttendanceApprovalStatus, ManualEntryActionType, ManualEntrySource, UserType } from "@/actions/clientCommon";
import type { AttendanceData } from "@/components/common/attendance/AttendanceListItem";
import { AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import { getApprovalActorStatus, isCompanyApprovalPending, canUserActOnApproval } from "@/helpers/attendanceApprovalStatusHelper";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import type { ManualAttendanceApprovalRequestSummary } from "@/modals/ManualAttendanceApprovalPromptModal";
import { getPendingManualEntryRequests } from "@/helpers/manualEntryShiftHelper";

export const SUPERVISOR_ATTENDANCE_PERMISSIONS = [
  "attendance_list",
  "attendance_upsert_manual",
  "attendance_delete",
] as const;

export function supervisorHasAttendancePermission(permissions: string[] = []): boolean {
  return SUPERVISOR_ATTENDANCE_PERMISSIONS.some((permission) =>
    permissions.includes(permission)
  );
}

/** Company always; supervisor when any attendance permission is granted. */
export function canCompanySideActOnAttendance(
  userType?: number,
  permissions: string[] = []
): boolean {
  if (userType === UserType.COMPANY) return true;
  if (userType === UserType.COMPANY_ROLE) return supervisorHasAttendancePermission(permissions);
  return false;
}

/** Attendance Approvals — list access */
export function canListAttendanceApprovals(
  userType?: number,
  permissions: string[] = []
): boolean {
  if (
    userType === UserType.COMPANY ||
    userType === UserType.SITE_MANAGEMENT ||
    userType === UserType.SITE_SUPERVISOR
  ) {
    return true;
  }
  if (userType === UserType.COMPANY_ROLE) return permissions.includes("attendance_approval_list");
  return false;
}

/** Attendance Approvals — approve/reject */
export function canAddAttendanceApprovals(
  userType?: number,
  permissions: string[] = []
): boolean {
  // Site management: view-only (no approve / reject)
  if (userType === UserType.COMPANY || userType === UserType.SITE_SUPERVISOR) return true;
  if (userType === UserType.COMPANY_ROLE) return permissions.includes("attendance_approval_add");
  return false;
}

/** Manual Entry — list access */
export function canListManualEntries(
  userType?: number,
  permissions: string[] = []
): boolean {
  if (userType === UserType.COMPANY || userType === UserType.SITE_MANAGEMENT) return true;
  if (userType === UserType.COMPANY_ROLE) return permissions.includes("manual_entry_list");
  return false;
}

/** Manual Entry — create / cancel (site management: view-only; SS: Guards only, never self) */
export function canAddManualEntries(
  userType?: number,
  permissions: string[] = []
): boolean {
  if (userType === UserType.COMPANY) return true;
  if (userType === UserType.SITE_SUPERVISOR) return true;
  if (userType === UserType.COMPANY_ROLE) return permissions.includes("manual_entry_add");
  return false;
}

/** Manual Entry — approve / reject (company side only; site cannot review) */
export function canReviewManualEntries(
  userType?: number,
  permissions: string[] = []
): boolean {
  if (userType === UserType.COMPANY) return true;
  if (userType === UserType.COMPANY_ROLE) return permissions.includes("manual_entry_add");
  return false;
}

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

  return isCompanyApprovalPending({
    siteStatus,
    companyStatus,
  });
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
  /** Attendance subject userType — required so SS cannot add for self / other SS. */
  subjectUserType?: number | null;
}): boolean {
  const {
    canUpsert,
    attendances,
    isToday,
    userType,
    hasPendingManualEntry,
    subjectUserType,
  } = options;

  if (!canUpsert) return false;
  if (isToday) return false;
  if (
    !canSiteSupervisorManualEntryForSubject({
      actorUserType: userType,
      subjectUserType,
    })
  ) {
    return false;
  }
  if (hasPendingAttendanceApproval(attendances)) return false;
  if (
    hasPendingManualEntry &&
    (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE)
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
  const blockingActionTypes = new Set([
    ManualEntryActionType.PENALTY_DEDUCTION,
    ManualEntryActionType.HALF_DAY,
    ManualEntryActionType.ABSENT,
    ManualEntryActionType.EDIT_ATTENDANCE,
  ]);

  return getPendingManualEntryRequests(attendanceData).some((request) =>
    blockingActionTypes.has(Number(request.actionType) as ManualEntryActionType)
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

  // Site management: list + detail only (no delete)
  const hasDeleteRole =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && supervisorHasAttendancePermission(permissions));

  if (!hasDeleteRole) return false;
  if (isToday) return false;
  if (
    hasBlockingPendingManualEntry ??
    (hasPendingManualEntry === true)
  ) {
    return false;
  }
  if (attendanceSessionHasPendingApproval(attendance)) return false;

  return true;
}

export function canEditAttendanceSession(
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

  // Site management: list + detail only (no edit)
  const hasEditRole =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && supervisorHasAttendancePermission(permissions));

  if (!hasEditRole) return false;
  if (isToday) return false;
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
  // Site management: list + detail only (no add / manual upsert)
  if (userType === UserType.COMPANY) {
    return true;
  }
  // Site Supervisor: only for Employee (Guard) rows — never personal / SS subjects.
  if (userType === UserType.SITE_SUPERVISOR) {
    return true;
  }
  if (userType === UserType.COMPANY_ROLE) {
    return supervisorHasAttendancePermission(permissions);
  }
  return false;
}

/** SS may file Manual Entry only when the attendance subject is an Employee (Guard). */
export function canSiteSupervisorManualEntryForSubject(options: {
  actorUserType?: number;
  subjectUserType?: number | null;
}): boolean {
  if (options.actorUserType !== UserType.SITE_SUPERVISOR) return true;
  return Number(options.subjectUserType) === UserType.GUARD;
}

function mapApprovalRequest(
  request: NonNullable<AttendanceSession["checkInApprovalRequest"]>
): ManualAttendanceApprovalRequestSummary {
  const { siteStatus, companyStatus } = getApprovalActorStatus(request);

  return {
    _id: String(request._id),
    type: request.type,
    siteStatus,
    companyStatus,
    rejectionActionType: request.rejectionActionType ?? null,
    penaltyAmount: request.penaltyAmount ?? null,
    rejectionReason: request.rejectionReason ?? null,
    isManualEntry: request.isManualEntry ?? false,
    scheduledTime: request.scheduledTime,
    actualTime: request.actualTime,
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

    return {
      _id: String(request._id),
      type: request.type ?? 1,
      siteStatus,
      companyStatus,
      rejectionActionType: request.rejectionActionType ?? null,
      penaltyAmount: request.penaltyAmount ?? null,
      rejectionReason: request.rejectionReason ?? null,
      minutesDeviation: request.minutesDeviation,
      graceMinutes: request.graceMinutes,
      isManualEntry: request.isManualEntry ?? true,
      scheduledTime: request.scheduledTime,
      actualTime: request.actualTime,
    };
  });
}

export function collectPendingApprovalRequests(
  attendances?: AttendanceData["attendances"]
): ManualAttendanceApprovalRequestSummary[] {
  return collectAttendanceApprovalRequests(attendances).filter((request) =>
    isCompanyApprovalPending(request)
  );
}

export type PendingApprovalScopeCounts = {
  sitePending: number;
  companyAwaiting: number;
  total: number;
};

export function collectPendingApprovalScopeCounts(
  attendances?: AttendanceData["attendances"]
): PendingApprovalScopeCounts {
  const requests = collectPendingApprovalRequests(attendances);
  let sitePending = 0;
  let companyAwaiting = 0;

  for (const request of requests) {
    const { siteStatus, companyStatus } = getApprovalActorStatus(request);
    if (
      siteStatus === AttendanceApprovalStatus.PENDING &&
      companyStatus === AttendanceApprovalStatus.PENDING
    ) {
      sitePending += 1;
    } else if (companyStatus === AttendanceApprovalStatus.PENDING) {
      companyAwaiting += 1;
    }
  }

  return { sitePending, companyAwaiting, total: requests.length };
}

export function collectDayPendingReviewCount(
  attendanceData: Pick<
    AttendanceData,
    "attendances" | "pendingManualEntryRequest" | "pendingManualEntryRequests"
  >,
  userType?: number
): number {
  return (
    getPendingManualEntryRequests(attendanceData).length +
    collectUserActionablePendingApprovalRequests(attendanceData.attendances, userType).length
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
