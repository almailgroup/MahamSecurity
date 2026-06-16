import { AttendanceApprovalStatus, UserType } from "@/actions/clientCommon";
import type { AttendanceData } from "@/components/common/attendance/AttendanceListItem";
import type { ManualAttendanceApprovalRequestSummary } from "@/modals/ManualAttendanceApprovalPromptModal";
import { getEffectiveApprovalStatus } from "@/helpers/attendanceApprovalStatusHelper";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";

type AttendanceSession = AttendanceData["attendances"][number];

export function hasPendingAttendanceApproval(
  attendances?: AttendanceData["attendances"]
): boolean {
  if (!attendances?.length) return false;

  return attendances.some(
    (attendance) =>
      attendance.checkInApprovalStatus === AttendanceApprovalStatus.PENDING ||
      attendance.checkOutApprovalStatus === AttendanceApprovalStatus.PENDING
  );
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
  const siteStatus = request.siteStatus ?? AttendanceApprovalStatus.PENDING;
  const companyStatus = request.companyStatus ?? AttendanceApprovalStatus.PENDING;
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
  if (!attendances?.length) return [];

  const seen = new Set<string>();
  const requests: ManualAttendanceApprovalRequestSummary[] = [];

  for (const attendance of attendances) {
    if (
      attendance.checkInApprovalStatus === AttendanceApprovalStatus.PENDING &&
      attendance.checkInApprovalRequest?._id
    ) {
      const id = String(attendance.checkInApprovalRequest._id);
      if (!seen.has(id)) {
        seen.add(id);
        requests.push(mapApprovalRequest(attendance.checkInApprovalRequest));
      }
    }

    if (
      attendance.checkOutApprovalStatus === AttendanceApprovalStatus.PENDING &&
      attendance.checkOutApprovalRequest?._id
    ) {
      const id = String(attendance.checkOutApprovalRequest._id);
      if (!seen.has(id)) {
        seen.add(id);
        requests.push(mapApprovalRequest(attendance.checkOutApprovalRequest));
      }
    }
  }

  return requests;
}

export function getApprovalTypeLabel(t: (key: string) => string, type: number): string {
  return getAttendanceApprovalTypeLabel(t, type);
}

export function getManualApprovalEntryMessage(t: (key: string) => string, type: number): string {
  const typeLabel = getApprovalTypeLabel(t, type);
  return t("attendance.manual_approval_entry_message").replace("{{type}}", typeLabel);
}
