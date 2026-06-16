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

export const buildAttendanceApprovalActionLockKey = (approvalRequestId: string) =>
  `lock:attendance:approval:${approvalRequestId}`;
