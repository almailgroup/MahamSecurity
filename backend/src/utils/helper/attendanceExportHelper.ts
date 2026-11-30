import moment from "moment-timezone";
import {
  AttendanceApprovalStatus,
  AttendanceRejectionActionType,
  DailyAttendanceStatus,
  LeaveDurationType,
  ManualEntryActionType,
} from "../enum";
import { calendarDateKeyInZone, extractWallCalendarYmd, resolveAttendanceZone } from "./attendanceDateHelper";
import { isLateCheckIn, minutesAfterGrace } from "./attendanceGraceHelper";
import { DEFAULT_LATE_CHECK_IN_MINUTES } from "../constants/graceConfigConstants";

// Side-effect locale loads (no TS module declarations for these paths)
require("moment/locale/ar");
require("moment/locale/hi");
require("moment/locale/ur");
require("moment/locale/ne");
require("moment/locale/ta");
// defineLocale() sets the last loaded locale as global — keep English as default.
moment.locale("en");

export type AttendanceExportTranslate = (
  key: string,
  options?: Record<string, unknown>
) => string;

/** Convert Western digits to locale digits (e.g. Hindi १२३, Urdu ۰۱۲, Tamil ௧௨௩). */
const LOCALE_DIGIT_MAPS: Record<string, Record<string, string>> = {
  // Devanagari (Hindi + Nepali)
  hi: {
    "0": "०",
    "1": "१",
    "2": "२",
    "3": "३",
    "4": "४",
    "5": "५",
    "6": "६",
    "7": "७",
    "8": "८",
    "9": "९",
  },
  ne: {
    "0": "०",
    "1": "१",
    "2": "२",
    "3": "३",
    "4": "४",
    "5": "५",
    "6": "६",
    "7": "७",
    "8": "८",
    "9": "९",
  },
  // Tamil decimal
  ta: {
    "0": "௦",
    "1": "௧",
    "2": "௨",
    "3": "௩",
    "4": "௪",
    "5": "௫",
    "6": "௬",
    "7": "௭",
    "8": "௮",
    "9": "௯",
  },
  // Extended Arabic-Indic (Persian/Urdu)
  ur: {
    "0": "۰",
    "1": "۱",
    "2": "۲",
    "3": "۳",
    "4": "۴",
    "5": "۵",
    "6": "۶",
    "7": "۷",
    "8": "۸",
    "9": "۹",
  },
  // Eastern Arabic-Indic
  ar: {
    "0": "٠",
    "1": "١",
    "2": "٢",
    "3": "٣",
    "4": "٤",
    "5": "٥",
    "6": "٦",
    "7": "٧",
    "8": "٨",
    "9": "٩",
  },
};

const mapDigitsWithLocale = (text: string, lng: string): string => {
  const baseLng = (lng || "en").split("-")[0].toLowerCase();
  const digitMap = LOCALE_DIGIT_MAPS[baseLng];
  if (!digitMap) return text;
  return text.replace(/\d/g, (digit) => digitMap[digit] ?? digit);
};

export const localizeExportDigits = (value: string | number, lng = "en"): string => {
  const text = String(value);
  if (!lng || lng === "en") return text;

  const localeData = moment.localeData(lng) as moment.Locale & {
    postformat?: (input: string) => string;
  };

  // Prefer moment postformat when it actually converts digits (hi/ar).
  if (typeof localeData.postformat === "function") {
    const formatted = localeData.postformat(text);
    if (formatted !== text && /[٠-٩۰-۹०-९௦-௯]/.test(formatted)) {
      return formatted;
    }
  }

  // moment `ur` / `ne` / `ta` may have no digit postformat — map manually.
  return mapDigitsWithLocale(text, lng);
};

export type AttendanceExportStatusKey =
  | "week_off"
  | "holiday"
  | "holiday_named"
  | "half_day_leave_first_half"
  | "half_day_leave_second_half"
  | "full_day_leave"
  | "half_day_present_first_half"
  | "half_day_present_second_half"
  | "half_day_present"
  | "half_day"
  | "absent"
  | "present"
  | "scheduled"
  | "dash";

type AttendanceExportStatusMeta = {
  key: AttendanceExportStatusKey;
  holidayTitle?: string;
};

type AttendanceExportPenaltyMeta = {
  key: "dash" | "penalty" | "penalty_with_amount" | "pending_approval";
  amount?: number | string;
};

const formatMinutesAsHoursAndMinutes = (
  minutes: number | null | undefined,
  t: AttendanceExportTranslate,
  lng: string
): string => {
  if (minutes == null || minutes <= 0) return "-";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return t("attendance.export.hours_minutes", {
    hours: localizeExportDigits(String(hours).padStart(2, "0"), lng),
    mins: localizeExportDigits(String(mins).padStart(2, "0"), lng),
  });
};

const formatLateMinutes = (
  minutes: number | null,
  t: AttendanceExportTranslate,
  lng: string
): string => {
  if (minutes == null || minutes <= 0) return "-";
  return t("attendance.export.late_minutes", {
    minutes: localizeExportDigits(minutes, lng),
  });
};

export const formatAttendanceSessionHistory = (
  attendances: Array<{ checkIn?: Date | string; checkOut?: Date | string | null; autoCheckedOut?: boolean }> | undefined,
  tz: string,
  lng = "en",
  missingLabel = "MISSING"
): string => {
  if (!attendances?.length) return "-";

  const sessions = [...attendances]
    .filter((session) => session.checkIn)
    .sort(
      (a, b) =>
        new Date(a.checkIn as string | Date).getTime() -
        new Date(b.checkIn as string | Date).getTime()
    )
    .map((session) => {
      const checkIn = moment(session.checkIn).tz(tz).locale(lng).format("HH:mm");
      if (session.checkOut) {
        const checkOut = moment(session.checkOut).tz(tz).locale(lng).format("HH:mm");
        if (session.autoCheckedOut) {
          return `${checkIn}-${checkOut} (${missingLabel})`;
        }
        return `${checkIn}-${checkOut}`;
      }
      return `${checkIn}-`;
    });

  return sessions.length ? sessions.join(" / ") : "-";
};

const getShiftStartMoment = (date: Date | string, startTime: string | undefined, tz: string) => {
  if (!startTime) return null;
  const [hh, mm] = startTime.split(":").map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  return moment.tz(date, tz).startOf("day").hour(hh).minute(mm).second(0).millisecond(0);
};

export const getAttendanceLateMinutes = (
  row: {
    date: Date | string;
    attendances?: Array<{
      checkIn?: Date | string;
      gracePolicySnapshot?: { lateCheckInTime?: number | null } | null;
    }>;
    shifting?: { startTime?: string | null } | null;
  },
  tz: string
): number | null => {
  const sessions = row.attendances?.filter((session) => session.checkIn) ?? [];
  if (!sessions.length) return null;

  const shiftStart = getShiftStartMoment(row.date, row.shifting?.startTime ?? undefined, tz);
  if (!shiftStart) return null;

  const firstSession = [...sessions].sort(
    (a, b) =>
      new Date(a.checkIn as string | Date).getTime() -
      new Date(b.checkIn as string | Date).getTime()
  )[0];
  const checkIn = new Date(firstSession.checkIn as string | Date);
  const graceMinutes =
    firstSession.gracePolicySnapshot?.lateCheckInTime ?? DEFAULT_LATE_CHECK_IN_MINUTES;

  if (!isLateCheckIn(checkIn, shiftStart.toDate(), graceMinutes)) {
    return null;
  }

  const lateMinutes = minutesAfterGrace(checkIn, shiftStart.toDate(), graceMinutes);
  return lateMinutes > 0 ? lateMinutes : 1;
};

export const getAttendancePenaltyMeta = (row: any): AttendanceExportPenaltyMeta => {
  if (
    row.hasApprovalRejection &&
    row.approvalRejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
  ) {
    return row.manualEntryPenaltyAmount
      ? { key: "penalty_with_amount", amount: row.manualEntryPenaltyAmount }
      : { key: "penalty" };
  }

  if (
    row.hasManualEntryAction &&
    row.manualEntryActionType === ManualEntryActionType.PENALTY_DEDUCTION
  ) {
    return row.manualEntryPenaltyAmount
      ? { key: "penalty_with_amount", amount: row.manualEntryPenaltyAmount }
      : { key: "penalty" };
  }

  let maxPenalty: number | null = null;
  for (const session of row.attendances ?? []) {
    for (const amount of [session.checkInPenaltyAmount, session.checkOutPenaltyAmount]) {
      if (amount != null && (maxPenalty == null || amount > maxPenalty)) {
        maxPenalty = amount;
      }
    }
  }
  if (maxPenalty != null) {
    return { key: "penalty_with_amount", amount: maxPenalty };
  }

  const hasPendingApproval = (row.attendances ?? []).some(
    (session: any) =>
      session.checkInApprovalStatus === AttendanceApprovalStatus.PENDING ||
      session.checkOutApprovalStatus === AttendanceApprovalStatus.PENDING
  );
  if (hasPendingApproval) {
    return { key: "pending_approval" };
  }

  return { key: "dash" };
};

const isScheduledDayPastShiftStart = (row: any, tz: string): boolean => {
  const startTime = row.shifting?.startTime;
  if (!startTime) return true;

  const shiftStart = getShiftStartMoment(row.date, startTime, tz);
  if (!shiftStart) return true;

  return moment.tz(tz).isSameOrAfter(shiftStart);
};

export const getDetailedAttendanceStatusMeta = (
  row: any,
  tz?: string
): AttendanceExportStatusMeta => {
  const hasSessions = (row.attendances?.length ?? 0) > 0;
  const zone = resolveAttendanceZone(tz);

  if (
    row.status === DailyAttendanceStatus.CMP_NOT_AVAILABLE ||
    row.autoAttendanceStatus === DailyAttendanceStatus.CMP_NOT_AVAILABLE
  ) {
    return { key: "week_off" };
  }

  if (row.status === DailyAttendanceStatus.HOLIDAY) {
    return row.holiday?.title
      ? { key: "holiday_named", holidayTitle: row.holiday.title }
      : { key: "holiday" };
  }

  if (row.status === DailyAttendanceStatus.LEAVE || row.hasLeaveApplied) {
    const duration = row.leaveDurationType ?? row.leave?.leaveDurationType;
    if (duration === LeaveDurationType.FIRST_HALF) {
      return {
        key: hasSessions ? "half_day_present_first_half" : "half_day_leave_first_half",
      };
    }
    if (duration === LeaveDurationType.SECOND_HALF) {
      return {
        key: hasSessions ? "half_day_present_second_half" : "half_day_leave_second_half",
      };
    }
    return { key: "full_day_leave" };
  }

  if (row.hasManualEntryAction && row.manualEntryActionType === ManualEntryActionType.HALF_DAY) {
    return { key: hasSessions ? "half_day_present" : "half_day" };
  }

  if (row.hasManualEntryAction && row.manualEntryActionType === ManualEntryActionType.ABSENT) {
    return { key: "absent" };
  }

  if (
    row.hasApprovalRejection &&
    row.approvalRejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT &&
    !hasSessions
  ) {
    return { key: "absent" };
  }

  if (row.status === DailyAttendanceStatus.ABSENT && !hasSessions) {
    return { key: "absent" };
  }

  if (hasSessions) {
    return { key: "present" };
  }

  if (row.status === DailyAttendanceStatus.SCHEDULED) {
    const rowYmd =
      (typeof row.date === "string" ? extractWallCalendarYmd(row.date) : null) ??
      calendarDateKeyInZone(row.date, zone);
    const todayYmd = moment.tz(zone).locale("en").format("YYYY-MM-DD");
    if (rowYmd === todayYmd) {
      return { key: "scheduled" };
    }
    if (isScheduledDayPastShiftStart(row, zone)) {
      return { key: "absent" };
    }
    return { key: "scheduled" };
  }

  if (row.status === DailyAttendanceStatus.PRESENT) {
    return { key: "present" };
  }

  return { key: "dash" };
};

const translateStatus = (
  meta: AttendanceExportStatusMeta,
  t: AttendanceExportTranslate
): string => {
  if (meta.key === "holiday_named") {
    return t("attendance.export.status.holiday_named", { title: meta.holidayTitle });
  }
  if (meta.key === "dash") return "-";
  return t(`attendance.export.status.${meta.key}`);
};

const translatePenalty = (
  meta: AttendanceExportPenaltyMeta,
  t: AttendanceExportTranslate,
  lng: string
): string => {
  if (meta.key === "dash") return "-";
  if (meta.key === "penalty_with_amount") {
    return t("attendance.export.penalty_with_amount", {
      amount: localizeExportDigits(meta.amount ?? 0, lng),
    });
  }
  return t(`attendance.export.${meta.key}`);
};

export interface AttendanceExportRow {
  date: string;
  day: string;
  dateSortValue: string;
  employeeName: string;
  siteName: string;
  attendanceHistory: string;
  workHours: string;
  grossHours: string;
  late: string;
  penalty: string;
  status: string;
  statusKey: AttendanceExportStatusKey;
  guardId: string;
  hasCountablePenalty: boolean;
}

export const buildAttendanceExportRow = (
  row: any,
  tz: string,
  t: AttendanceExportTranslate,
  lng = "en"
): AttendanceExportRow => {
  const lateMinutes = getAttendanceLateMinutes(row, tz);
  const statusMeta = getDetailedAttendanceStatusMeta(row, tz);
  const status = translateStatus(statusMeta, t);
  const penaltyMeta = getAttendancePenaltyMeta(row);
  let attendanceHistory = formatAttendanceSessionHistory(
    row.attendances,
    tz,
    lng,
    t("attendance.export.missing")
  );

  if (attendanceHistory === "-") {
    if (statusMeta.key === "absent") {
      attendanceHistory = t("attendance.export.status.absent");
    } else if (statusMeta.key.includes("leave")) {
      attendanceHistory = t("attendance.export.leave");
    }
  }

  const localizedDate = moment(row.date).tz(tz).locale(lng);
  return {
    date: localizeExportDigits(localizedDate.format("DD-MMM-YYYY"), lng),
    day: localizedDate.format("ddd"),
    dateSortValue: moment(row.date).tz(tz).format("YYYY-MM-DD"),
    employeeName: row.guard?.name || "-",
    siteName: row.site?.name || "-",
    attendanceHistory,
    workHours: formatMinutesAsHoursAndMinutes(row.effectiveMinutes, t, lng),
    grossHours: formatMinutesAsHoursAndMinutes(row.grossMinutes, t, lng),
    late: formatLateMinutes(lateMinutes, t, lng),
    penalty: translatePenalty(penaltyMeta, t, lng),
    status,
    statusKey: statusMeta.key,
    guardId: String(row.guard?._id || row.assigneeId || row.guardId || ""),
    hasCountablePenalty:
      penaltyMeta.key === "penalty" || penaltyMeta.key === "penalty_with_amount",
  };
};

export interface AttendanceEmployeeExportSection {
  employeeName: string;
  siteName: string;
  rows: AttendanceExportRow[];
  summary: {
    totalDays: number;
    present: number;
    absent: number;
    leave: number;
    weekOff: number;
    lateCount: number;
    penaltyCount: number;
  };
  summaryLabels: {
    totalDays: string;
    present: string;
    absent: string;
    leave: string;
    weekOff: string;
    lateCount: string;
    penaltyCount: string;
  };
}

const isPresentStatus = (key: AttendanceExportStatusKey) =>
  key === "present" || key.startsWith("half_day_present");

const isLeaveStatus = (key: AttendanceExportStatusKey) => key.includes("leave");

export const groupAttendanceExportRowsByEmployee = (
  rows: AttendanceExportRow[],
  lng = "en"
): AttendanceEmployeeExportSection[] => {
  const grouped = new Map<string, AttendanceExportRow[]>();

  for (const row of rows) {
    const key = row.guardId || row.employeeName;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key)!.push(row);
  }

  return Array.from(grouped.values()).map((employeeRows) => {
    const sortedRows = [...employeeRows].sort((a, b) =>
      a.dateSortValue.localeCompare(b.dateSortValue)
    );

    const summary = {
      totalDays: sortedRows.length,
      present: sortedRows.filter((row) => isPresentStatus(row.statusKey)).length,
      absent: sortedRows.filter((row) => row.statusKey === "absent").length,
      leave: sortedRows.filter((row) => isLeaveStatus(row.statusKey)).length,
      weekOff: sortedRows.filter((row) => row.statusKey === "week_off").length,
      lateCount: sortedRows.filter((row) => row.late !== "-").length,
      penaltyCount: sortedRows.filter((row) => row.hasCountablePenalty).length,
    };

    return {
      employeeName: sortedRows[0]?.employeeName || "-",
      siteName: sortedRows[0]?.siteName || "-",
      rows: sortedRows,
      summary,
      summaryLabels: {
        totalDays: localizeExportDigits(summary.totalDays, lng),
        present: localizeExportDigits(summary.present, lng),
        absent: localizeExportDigits(summary.absent, lng),
        leave: localizeExportDigits(summary.leave, lng),
        weekOff: localizeExportDigits(summary.weekOff, lng),
        lateCount: localizeExportDigits(summary.lateCount, lng),
        penaltyCount: localizeExportDigits(summary.penaltyCount, lng),
      },
    };
  });
};

export const getAttendanceExportBadgeClass = (statusKey: AttendanceExportStatusKey): string => {
  if (statusKey === "present" || statusKey.startsWith("half_day_present")) {
    return "badge-success";
  }
  if (statusKey === "absent") {
    return "badge-danger";
  }
  if (statusKey.includes("leave") || statusKey === "half_day") {
    return "badge-warning";
  }
  if (statusKey === "week_off") {
    return "badge-muted";
  }
  return "badge-info";
};
