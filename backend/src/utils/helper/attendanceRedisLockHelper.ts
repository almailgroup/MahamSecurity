export const buildAttendanceCheckInLockKey = (guardId: string) =>
  `lock:attendance:checkIn:${guardId}`;

export const buildAttendanceCheckOutLockKey = (guardId: string) =>
  `lock:attendance:checkOut:${guardId}`;

export const buildManualAttendanceUpdateLockKey = (attendanceId: string) =>
  `lock:attendance:manual:update:${attendanceId}`;

export const buildManualAttendanceCreateLockKey = (
  guardId: string,
  schedulingId: string,
  dateKey: string
) => `lock:attendance:manual:create:${guardId}:${schedulingId}:${dateKey}`;

export const buildManualEntryApproveLockKey = (requestId: string) =>
  `lock:attendance:manual:approve:${requestId}`;

export const buildManualEntryRejectLockKey = (requestId: string) =>
  `lock:attendance:manual:reject:${requestId}`;

export const buildManualEntryCancelLockKey = (requestId: string) =>
  `lock:attendance:manual:cancel:${requestId}`;

export const buildManualEntryDeleteLockKey = (attendanceId: string) =>
  `lock:attendance:manual:delete:${attendanceId}`;

export const buildAttendanceApprovalActionLockKey = (approvalRequestId: string) =>
  `lock:attendance:approval:${approvalRequestId}`;
