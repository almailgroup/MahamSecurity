import moment from "moment-timezone";
import { TaskActiveStatus, TaskPriority, TaskSkipReason, TaskStatus, TaskType, TaskApprovedStatus, UserType } from "../enum";
import { localizeExportDigits } from "./attendanceExportHelper";

export type TaskExportTranslate = (key: string, options?: Record<string, unknown>) => string;

require("moment/locale/ar");
require("moment/locale/hi");
require("moment/locale/ur");
require("moment/locale/ne");
require("moment/locale/ta");
moment.locale("en");

export const getTaskExportTypeLabel = (type: number, t: TaskExportTranslate): string => {
  if (type === TaskType.DAILY) return t("task.export.type_daily");
  if (type === TaskType.WEEKLY) return t("task.export.type_weekly");
  if (type === TaskType.ONE_TIME) return t("task.export.type_one_time");
  return t("task.export.type_unknown");
};

export const getTaskExportPriorityLabel = (priority: number, t: TaskExportTranslate): string => {
  if (priority === TaskPriority.LOW) return t("task.export.priority_low");
  if (priority === TaskPriority.HIGH) return t("task.export.priority_high");
  if (priority === TaskPriority.URGENT) return t("task.export.priority_urgent");
  return t("task.export.priority_medium");
};

export const getTaskExportAssigneeTypeLabel = (userType: number, t: TaskExportTranslate): string => {
  return userType === UserType.SITE_SUPERVISOR
    ? t("task.export.assignee_site")
    : t("task.export.assignee_employee");
};

export const getTaskExportActiveStatusLabel = (status: number, t: TaskExportTranslate): string => {
  return status === TaskActiveStatus.ACTIVE
    ? t("task.export.status_active")
    : t("task.export.status_inactive");
};

export const getTaskExportScheduleStatusLabel = (status: number, t: TaskExportTranslate): string => {
  if (status === TaskStatus.PENDING) return t("task.export.pending");
  if (status === TaskStatus.IN_PROGRESS) return t("task.export.in_progress");
  if (status === TaskStatus.COMPLETED) return t("task.export.completed");
  if (status === TaskStatus.CANCELED) return t("task.export.cancelled");
  if (status === TaskStatus.RESCHEDULED) return t("task.export.rescheduled");
  return "-";
};

export const getTaskExportApprovalStatusLabel = (
  isApproved: number | null | undefined,
  t: TaskExportTranslate
): string => {
  if (isApproved === TaskApprovedStatus.PENDING) return t("task.export.pending");
  if (isApproved === TaskApprovedStatus.APPROVED) return t("task.export.approved");
  return "-";
};

export const formatTaskExportDate = (date: Date | string, tz: string, lng: string): string => {
  return localizeExportDigits(moment(date).tz(tz).locale(lng).format("YYYY-MM-DD"), lng);
};

export const formatTaskExportDateTime = (date: Date | string, tz: string, lng: string): string => {
  return localizeExportDigits(
    moment(date).tz(tz).locale(lng).format("YYYY-MM-DD HH:mm"),
    lng
  );
};

const exportSkipReasonLabel = (
  skipReason: number | null | undefined,
  t: TaskExportTranslate
): string | null => {
  if (skipReason === TaskSkipReason.LEAVE) return t("task.skip_on_leave");
  if (skipReason === TaskSkipReason.HOLIDAY) return t("task.skip_holiday");
  if (skipReason === TaskSkipReason.WEEK_OFF) return t("task.skip_week_off");
  return null;
};

/** Status text plus the day a rescheduled row was moved from, so two rows on one date stay distinct. */
export const getTaskExportStatusWithRescheduleOrigin = (
  row: {
    status?: number | null;
    rescheduledFromDate?: Date | string | null;
    rescheduledFromSkipReason?: number | null;
  },
  t: TaskExportTranslate,
  tz: string,
  lng: string
): string => {
  const statusLabel = getTaskExportScheduleStatusLabel(Number(row?.status), t);
  if (!row?.rescheduledFromDate) return statusLabel;
  const date = formatTaskExportDate(row.rescheduledFromDate, tz, lng);
  const reason = exportSkipReasonLabel(row.rescheduledFromSkipReason, t);
  const fromLabel = reason
    ? t("task.rescheduled_from_with_reason", { date, reason })
    : t("task.rescheduled_from", { date });
  return `${statusLabel} | ${fromLabel}`;
};

export const buildTaskSummaryExportLabels = (t: TaskExportTranslate, lng: string, totalCount: number) => ({
  summaryReportTitle: t("task.export.summary_report_title"),
  reportGeneratedOnPrefix: t("task.export.report_generated_on_prefix"),
  totalTasks: t("task.export.total_tasks", {
    count: localizeExportDigits(totalCount, lng),
  }),
  title: t("task.export.title"),
  description: t("task.export.description"),
  priority: t("task.export.priority"),
  type: t("task.export.type"),
  assigneeType: t("task.export.assignee_type"),
  assignee: t("task.export.assignee"),
  employeeSite: t("task.export.employee_site"),
  startDate: t("task.export.start_date"),
  endDate: t("task.export.end_date"),
  status: t("task.export.status"),
  docs: t("task.export.docs"),
  documentsCount: t("task.export.documents_count"),
  pending: t("task.export.pending"),
  inProgress: t("task.export.in_progress"),
  completed: t("task.export.completed"),
  cancelled: t("task.export.cancelled"),
  approved: t("task.export.approved"),
  pendingApproval: t("task.export.pending_approval"),
  rescheduled: t("task.export.rescheduled"),
  pendingTasks: t("task.export.pending_tasks"),
  inProgressTasks: t("task.export.in_progress_tasks"),
  completedTasks: t("task.export.completed_tasks"),
  cancelledTasks: t("task.export.cancelled_tasks"),
  approvedTasks: t("task.export.approved_tasks"),
  pendingApprovalTasks: t("task.export.pending_approval_tasks"),
  rescheduledTasks: t("task.export.rescheduled_tasks"),
  noTasks: t("task.export.no_tasks"),
  na: t("task.export.na"),
  statusActive: t("task.export.status_active"),
});

export const buildTaskDetailExportLabels = (t: TaskExportTranslate, lng: string, totalCount: number) => ({
  detailReportTitle: t("task.export.detail_report_title"),
  reportGeneratedOnPrefix: t("task.export.report_generated_on_prefix"),
  totalRecords: t("task.export.total_records", {
    count: localizeExportDigits(totalCount, lng),
  }),
  title: t("task.export.title"),
  description: t("task.export.description"),
  assigneeType: t("task.export.assignee_type"),
  employeeSite: t("task.export.employee_site"),
  guardName: t("task.export.guard_name"),
  type: t("task.export.type"),
  status: t("task.export.status"),
  approvalStatus: t("task.export.approval_status"),
  startDate: t("task.export.start_date"),
  endDate: t("task.export.end_date"),
  createdAt: t("task.export.created_at"),
  completedAt: t("task.export.completed_at"),
  guardNotes: t("task.export.guard_notes"),
  photosCount: t("task.export.photos_count"),
  inProgressNotes: t("task.export.in_progress_notes"),
  completedNotes: t("task.export.completed_notes"),
  noTasks: t("task.export.no_detail_records"),
});

export { localizeExportDigits };
