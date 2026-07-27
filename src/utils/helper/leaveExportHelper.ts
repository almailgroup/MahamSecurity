import moment from "moment-timezone";
import {
  LeaveApprovalStatus,
  LeaveDurationType,
  LeaveStatus,
} from "../enum";
import { localizeExportDigits } from "./attendanceExportHelper";

require("moment/locale/ar");
require("moment/locale/hi");
require("moment/locale/ur");
require("moment/locale/ne");
require("moment/locale/ta");
// defineLocale() sets the last loaded locale as global — keep English as default.
moment.locale("en");

export type LeaveExportTranslate = (
  key: string,
  options?: Record<string, unknown>
) => string;

export interface LeaveExportRow {
  id: string;
  employee: string;
  site: string;
  appliedBy: string;
  leaveType: string;
  duration: string;
  startDate: string;
  endDate: string;
  createdDate: string;
  siteApproval: string;
  companyApproval: string;
}

const formatDate = (
  date: Date | string | undefined,
  timezone: string,
  lng: string
): string => {
  if (!date) return "-";
  const value = moment(date).tz(timezone);
  return value.isValid()
    ? localizeExportDigits(value.locale(lng).format("DD-MM-YYYY"), lng)
    : "-";
};

const getApprovalLabel = (
  status: number | undefined,
  isCancelled: boolean,
  t: LeaveExportTranslate
): string => {
  if (isCancelled) return t("leave.export.cancelled");
  if (status === LeaveApprovalStatus.APPROVED) return t("leave.export.approved");
  if (status === LeaveApprovalStatus.REJECTED) return t("leave.export.rejected");
  return t("leave.export.pending");
};

const getDurationLabel = (
  leaveDates: Array<{ durationType?: number }> | undefined,
  totalDays: number,
  t: LeaveExportTranslate,
  lng: string
): string => {
  const durationTypes = new Set(
    (leaveDates || []).map((entry) => Number(entry.durationType))
  );
  let duration = t("leave.export.mixed");
  if (durationTypes.size === 1) {
    const [durationType] = Array.from(durationTypes);
    if (durationType === LeaveDurationType.FULL_DAY) {
      duration = t("leave.export.full_day");
    } else if (durationType === LeaveDurationType.FIRST_HALF) {
      duration = t("leave.export.first_half");
    } else if (durationType === LeaveDurationType.SECOND_HALF) {
      duration = t("leave.export.second_half");
    }
  }
  return t("leave.export.days_with_duration", {
    count: localizeExportDigits(totalDays || 0, lng),
    duration,
  });
};

export const buildLeaveExportRow = (
  leave: any,
  index: number,
  timezone: string,
  t: LeaveExportTranslate,
  lng: string
): LeaveExportRow => {
  const guard = leave.userId || leave.user || {};
  const dates = [...(leave.leaveDate || [])].sort(
    (a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  const leaveName = leave.leaveName || "-";
  const leaveType = leave.leaveCode
    ? `${leaveName} (${leave.leaveCode})`
    : leaveName;
  const isCancelled =
    Boolean(leave.isCancelled) || Number(leave.status) === LeaveStatus.CANCELED;
  let siteStatus = leave.siteStatus;
  let companyStatus = leave.companyStatus;
  if (siteStatus == null && companyStatus == null) {
    if (Number(leave.status) === LeaveStatus.APPROVED) {
      siteStatus = LeaveApprovalStatus.APPROVED;
      companyStatus = LeaveApprovalStatus.APPROVED;
    } else if (Number(leave.status) === LeaveStatus.REJECTED) {
      siteStatus = LeaveApprovalStatus.REJECTED;
      companyStatus = LeaveApprovalStatus.REJECTED;
    }
  }

  return {
    id: localizeExportDigits(index + 1, lng),
    employee: guard.name || "-",
    site: leave.siteName || "-",
    appliedBy: leave.appliedBy?.name || guard.name || "-",
    leaveType,
    duration: getDurationLabel(leave.leaveDate, Number(leave.totalDays || 0), t, lng),
    startDate: formatDate(dates[0]?.date, timezone, lng),
    endDate: formatDate(dates[dates.length - 1]?.date, timezone, lng),
    createdDate: formatDate(leave.createdAt, timezone, lng),
    siteApproval: getApprovalLabel(siteStatus, isCancelled, t),
    companyApproval: getApprovalLabel(companyStatus, isCancelled, t),
  };
};

export { localizeExportDigits };
