import moment from "moment-timezone";
import mongoose from "mongoose";
import type { ShiftWindow } from "./attendanceGraceHelper";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { AttendanceShiftActionHistory } from "../../models/attendanceShiftActionHistoryModel";
import { Penalty } from "../../models/penaltyModel";
import { Scheduling } from "../../models/schedulingModel";
import { SelfieReminderActionHistory } from "../../models/selfieReminderActionHistoryModel";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import { Shifting } from "../../models/shiftingModel";
import { User } from "../../models/userModel";
import {
  AttendanceApprovalStatus,
  AttendanceRejectionActionType,
  AttendanceShiftHistoryEventType,
  SelfieReminderHistoryEventType,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
} from "../enum";
import { isCheckOutApprovalType } from "./attendanceApprovalTypeHelper";
import { hydrateApprovalActorStatuses } from "./attendanceApprovalStatusHelper";
import { formatAppCurrency } from "../constants/currencyConstants";
import { mapSelfieActionToRejectionType } from "./dayFinalActionHelper";

/** Synthetic type for unified Existing Actions (not stored on AttendanceApproval). */
export const SHIFT_HISTORY_TYPE_MISSED_SELFIE = 3;

export type ShiftActionConflict = {
  approvalRequestId: string;
  requestLabel: string;
  requestNumber: number;
  actionLabel: string;
  performedByName?: string;
  performedByUserType?: number | null;
  performedAt?: Date;
  status: number;
  companyStatus?: number;
  siteStatus?: number;
  type?: number;
  rejectionActionType?: number | null;
  penaltyAmount?: number | null;
  siteApprovedAt?: Date | null;
  companyApprovedAt?: Date | null;
  scheduledTime?: Date | null;
  actualTime?: Date | null;
  /** attendance = late CI / early CO; selfie = missed selfie review */
  sourceModule?: "attendance" | "selfie";
};

export type ShiftActionContext = {
  guardId: string;
  guardName?: string;
  shiftDate: Date;
  shiftName?: string;
  schedulingId: string;
  existingRequestActions: ShiftActionConflict[];
  displayableExistingActions: ShiftActionConflict[];
  warningMessageKey: string | null;
};

export function formatRejectionActionLabel(
  actionType?: AttendanceRejectionActionType | number | null,
  penaltyAmount?: number | null
): string {
  if (!actionType) return "Pending";
  switch (Number(actionType)) {
    case AttendanceRejectionActionType.FULL_DAY_ABSENT:
      return "Absent";
    case AttendanceRejectionActionType.HALF_DAY_LEAVE:
      return "Half Day";
    case AttendanceRejectionActionType.PENALTY_DEDUCTION:
      return penaltyAmount ? `Rejected + Penalty ${formatAppCurrency(penaltyAmount)}` : "Rejected + Penalty";
    case 4:
      return "Rejected";
    default:
      return "Unknown";
  }
}

export function formatApprovalRequestActionLabel(approval: {
  companyStatus?: number;
  siteStatus?: number;
  status?: number;
  type?: number;
  rejectionActionType?: number | null;
  penaltyAmount?: number | null;
  siteApprovedAt?: Date | null;
  companyApprovedAt?: Date | null;
}): string {
  const companyStatus =
    approval.companyStatus ??
    (approval.status === AttendanceApprovalStatus.APPROVED ||
    approval.status === AttendanceApprovalStatus.REJECTED
      ? approval.status
      : AttendanceApprovalStatus.PENDING);

  if (companyStatus === AttendanceApprovalStatus.APPROVED) {
    return "Approved";
  }
  if (companyStatus === AttendanceApprovalStatus.REJECTED) {
    return formatRejectionActionLabel(
      approval.rejectionActionType,
      approval.penaltyAmount
    );
  }
  if (approval.siteApprovedAt || approval.siteStatus === AttendanceApprovalStatus.APPROVED) {
    return "Partially Approved";
  }
  if (isCheckOutApprovalType(approval.type ?? 0)) {
    return "Pending Early Check-out";
  }
  return "Pending Late Check-in";
}

function requestOrdinalLabel(index: number): string {
  return `Request ${index + 1}`;
}

function requestOrdinalNumber(index: number): number {
  return index + 1;
}

export type ShiftActionHistoryEntry = {
  _id: string;
  approvalRequestId: string | null;
  eventType?: number | null;
  performedAt: Date | string;
  performedBy?: mongoose.Types.ObjectId | null;
  performedByName: string;
  performedByUserType?: number | null;
  remark?: string | null;
  previousStatus?: number | null;
  newStatus?: number | null;
  previousRejectionActionType?: number | null;
  newRejectionActionType?: number | null;
  previousPenaltyAmount?: number | null;
  newPenaltyAmount?: number | null;
  previousActionLabel: string;
  newActionLabel: string;
  requestLabel: string;
  requestType: number | null;
  requestOrder: number;
  linkedFromRequestNumber?: number | null;
  linkedFromRequestLabel?: string | null;
};

export type ShiftActionHistoryGroup = {
  approvalRequestId: string;
  requestLabel: string;
  requestNumber: number;
  requestType: number;
  scheduledTime?: Date | null;
  actualTime?: Date | null;
  entries: ShiftActionHistoryEntry[];
};

export async function recordShiftActionHistory(params: {
  companyId: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  siteManagementId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  shiftDate: Date;
  approvalRequestId?: mongoose.Types.ObjectId | string | null;
  eventType: AttendanceShiftHistoryEventType;
  previousStatus?: AttendanceApprovalStatus | null;
  newStatus?: AttendanceApprovalStatus | null;
  previousRejectionActionType?: AttendanceRejectionActionType | number | null;
  newRejectionActionType?: AttendanceRejectionActionType | number | null;
  previousPenaltyAmount?: number | null;
  newPenaltyAmount?: number | null;
  remark?: string | null;
  performedBy: mongoose.Types.ObjectId | string;
  performedAt?: Date;
}) {
  return AttendanceShiftActionHistory.create({
    companyId: params.companyId,
    guardId: params.guardId,
    siteManagementId: params.siteManagementId,
    schedulingId: params.schedulingId,
    shiftDate: params.shiftDate,
    approvalRequestId: params.approvalRequestId ?? null,
    eventType: params.eventType,
    previousStatus: params.previousStatus ?? null,
    newStatus: params.newStatus ?? null,
    previousRejectionActionType: params.previousRejectionActionType ?? null,
    newRejectionActionType: params.newRejectionActionType ?? null,
    previousPenaltyAmount: params.previousPenaltyAmount ?? null,
    newPenaltyAmount: params.newPenaltyAmount ?? null,
    remark: params.remark ?? null,
    performedBy: params.performedBy,
    performedAt: params.performedAt ?? moment.utc().toDate(),
  });
}

export async function findShiftApprovalsForDay(
  guardId: mongoose.Types.ObjectId | string,
  schedulingId: mongoose.Types.ObjectId | string,
  companyId: mongoose.Types.ObjectId | string,
  startOfDay: Date,
  endOfDay: Date,
  shiftWindow?: ShiftWindow | null
) {
  const actualTimeFilter = shiftWindow
    ? { $gte: shiftWindow.shiftStart, $lte: shiftWindow.shiftEnd }
    : { $gte: startOfDay, $lte: endOfDay };

  return AttendanceApproval.find({
    guardId,
    schedulingId,
    companyId,
    isDeleted: 0,
    actualTime: actualTimeFilter,
  }).sort({ createdAt: 1 });
}

type PerformerInfo = { name: string; userType?: number | null };

async function resolvePerformers(
  performerIds: mongoose.Types.ObjectId[]
): Promise<Map<string, PerformerInfo>> {
  const uniqueIds = [...new Set(performerIds.map((id) => String(id)))];
  if (!uniqueIds.length) return new Map();

  const users = await User.find({ _id: { $in: uniqueIds } })
    .select("name userType")
    .lean();
  const map = new Map<string, PerformerInfo>();
  for (const user of users) {
    map.set(String(user._id), {
      name: user.name ?? "Unknown",
      userType: user.userType ?? null,
    });
  }
  return map;
}

function getPerformerName(
  performerMap: Map<string, PerformerInfo>,
  id?: mongoose.Types.ObjectId | string | null,
  fallback = "Unknown"
): string {
  if (!id) return fallback;
  return performerMap.get(String(id))?.name ?? fallback;
}

function getPerformerUserType(
  performerMap: Map<string, PerformerInfo>,
  id?: mongoose.Types.ObjectId | string | null
): number | null {
  if (!id) return null;
  return performerMap.get(String(id))?.userType ?? null;
}

function renumberShiftActions(actions: ShiftActionConflict[]): ShiftActionConflict[] {
  const sorted = [...actions].sort((a, b) => {
    const aTime = a.performedAt ? new Date(a.performedAt).getTime() : 0;
    const bTime = b.performedAt ? new Date(b.performedAt).getTime() : 0;
    if (aTime !== bTime) return aTime - bTime;
    return String(a.approvalRequestId).localeCompare(String(b.approvalRequestId));
  });
  return sorted.map((item, index) => ({
    ...item,
    requestNumber: requestOrdinalNumber(index),
    requestLabel:
      item.sourceModule === "selfie"
        ? `Selfie ${requestOrdinalNumber(index)}`
        : requestOrdinalLabel(index),
  }));
}

async function listSelfieExistingShiftActions(params: {
  companyId: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  shiftDate: Date;
  excludeReminderId?: string | mongoose.Types.ObjectId | null;
}): Promise<ShiftActionConflict[]> {
  const companyId = new mongoose.Types.ObjectId(String(params.companyId));
  const guardId = new mongoose.Types.ObjectId(String(params.guardId));
  const schedulingId = new mongoose.Types.ObjectId(String(params.schedulingId));

  const historyMatch: Record<string, unknown> = {
    companyId,
    guardId,
    schedulingId,
    shiftDate: params.shiftDate,
    isDeleted: 0,
    eventType: {
      $in: [
        SelfieReminderHistoryEventType.APPROVED,
        SelfieReminderHistoryEventType.REJECTED,
        SelfieReminderHistoryEventType.ACTION_UPDATED,
      ],
    },
  };
  if (params.excludeReminderId) {
    historyMatch.selfieReminderId = {
      $ne: new mongoose.Types.ObjectId(String(params.excludeReminderId)),
    };
  }

  const historyRows = await SelfieReminderActionHistory.find(historyMatch)
    .sort({ performedAt: 1 })
    .lean();
  if (!historyRows.length) return [];

  const latestByReminder = new Map<string, (typeof historyRows)[number]>();
  for (const row of historyRows) {
    latestByReminder.set(String(row.selfieReminderId), row);
  }

  const reminderIds = [...latestByReminder.keys()].map(
    (id) => new mongoose.Types.ObjectId(id)
  );
  const reminders = await SelfieReminderRequest.find({
    _id: { $in: reminderIds },
    companyId,
    isDeleted: 0,
    reviewDecision: {
      $in: [
        SelfieReminderReviewDecision.ACCEPTED,
        SelfieReminderReviewDecision.REJECTED,
      ],
    },
  }).lean();
  if (!reminders.length) return [];

  const performerIds = reminders
    .map((r) => r.reviewedBy)
    .filter((id): id is mongoose.Types.ObjectId => id != null);
  for (const row of latestByReminder.values()) {
    if (row.performedBy) performerIds.push(row.performedBy as mongoose.Types.ObjectId);
  }
  const performerMap = await resolvePerformers(performerIds);

  const penaltyIds = reminders
    .map((r) => r.penaltyId)
    .filter((id): id is mongoose.Types.ObjectId => id != null);
  const penalties = penaltyIds.length
    ? await Penalty.find({ _id: { $in: penaltyIds } })
        .select("_id companyPenaltyAmount sitePenaltyAmount")
        .lean()
    : [];
  const penaltyAmountById = new Map(
    penalties.map((p) => [
      String(p._id),
      Number(p.companyPenaltyAmount ?? p.sitePenaltyAmount ?? 0) || 0,
    ])
  );

  return reminders.map((reminder) => {
    const reminderId = String(reminder._id);
    const latest = latestByReminder.get(reminderId);
    const isApproved =
      Number(reminder.reviewDecision) === SelfieReminderReviewDecision.ACCEPTED;
    const reviewAction =
      reminder.reviewAction != null ? Number(reminder.reviewAction) : null;
    const rejectionActionType =
      !isApproved && reviewAction != null
        ? mapSelfieActionToRejectionType(reviewAction as SelfieReminderReviewAction)
        : null;
    const historyPenalty =
      latest?.newPenaltyAmount != null ? Number(latest.newPenaltyAmount) : null;
    const penaltyAmount = isApproved
      ? null
      : historyPenalty != null && historyPenalty > 0
        ? historyPenalty
        : reminder.penaltyId
          ? penaltyAmountById.get(String(reminder.penaltyId)) ?? null
          : null;
    const status = isApproved
      ? AttendanceApprovalStatus.APPROVED
      : AttendanceApprovalStatus.REJECTED;
    const performerId =
      reminder.reviewedBy ?? (latest?.performedBy as mongoose.Types.ObjectId | undefined);

    return {
      approvalRequestId: reminderId,
      requestLabel: "Selfie",
      requestNumber: 0,
      actionLabel: formatApprovalRequestActionLabel({
        companyStatus: status,
        status,
        rejectionActionType,
        penaltyAmount,
      }),
      performedByName: performerId
        ? getPerformerName(performerMap, performerId)
        : undefined,
      performedByUserType: performerId
        ? getPerformerUserType(performerMap, performerId)
        : null,
      performedAt: reminder.reviewedAt ?? latest?.performedAt,
      status,
      companyStatus: status,
      siteStatus: status,
      type: SHIFT_HISTORY_TYPE_MISSED_SELFIE,
      rejectionActionType,
      penaltyAmount,
      siteApprovedAt: null as Date | null,
      companyApprovedAt: isApproved ? reminder.reviewedAt ?? null : null,
      scheduledTime: reminder.scheduledAt ?? reminder.sentAt ?? null,
      actualTime: reminder.deadlineAt ?? reminder.sentAt ?? null,
      sourceModule: "selfie" as const,
    };
  });
}

export async function buildShiftActionContextByKeys(params: {
  guardId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  startOfDay: Date;
  endOfDay: Date;
  excludeApprovalRequestId?: string | null;
  excludeSelfieReminderId?: string | null;
  guardName?: string;
  shiftWindow?: ShiftWindow | null;
}): Promise<ShiftActionContext> {
  const approvals = await findShiftApprovalsForDay(
    params.guardId,
    params.schedulingId,
    params.companyId,
    params.startOfDay,
    params.endOfDay,
    params.shiftWindow
  );

  const historyRows = await AttendanceShiftActionHistory.find({
    guardId: params.guardId,
    schedulingId: params.schedulingId,
    shiftDate: params.startOfDay,
    isDeleted: 0,
  })
    .sort({ performedAt: 1 })
    .lean();

  const firstHistoryByRequestId = new Map<string, (typeof historyRows)[number]>();
  for (const row of historyRows) {
    if (!row.approvalRequestId) continue;
    const requestId = String(row.approvalRequestId);
    if (!firstHistoryByRequestId.has(requestId)) {
      firstHistoryByRequestId.set(requestId, row);
    }
  }

  const performerIds: mongoose.Types.ObjectId[] = [];
  for (const approval of approvals) {
    if (approval.rejectedBy) performerIds.push(approval.rejectedBy);
    if (approval.companyApprovedBy) performerIds.push(approval.companyApprovedBy);
    if (approval.siteApprovedBy) performerIds.push(approval.siteApprovedBy);
  }
  for (const row of firstHistoryByRequestId.values()) {
    performerIds.push(row.performedBy);
  }

  const performerMap = await resolvePerformers(performerIds);
  const approvalById = new Map(approvals.map((approval) => [String(approval._id), approval]));

  const enrichWithCompanyActionMeta = (item: ShiftActionConflict): ShiftActionConflict => {
    const approval = approvalById.get(item.approvalRequestId);
    if (!approval) return item;

    const meta = hydrateApprovalActorStatuses(approval);

    if (meta.companyStatus === AttendanceApprovalStatus.APPROVED && approval.companyApprovedAt) {
      return {
        ...item,
        performedAt: approval.companyApprovedAt,
        performedByName: approval.companyApprovedBy
          ? getPerformerName(performerMap, approval.companyApprovedBy)
          : item.performedByName,
        performedByUserType: approval.companyApprovedBy
          ? getPerformerUserType(performerMap, approval.companyApprovedBy)
          : item.performedByUserType,
        companyApprovedAt: approval.companyApprovedAt,
      };
    }

    if (meta.companyStatus === AttendanceApprovalStatus.REJECTED) {
      return {
        ...item,
        performedAt: approval.rejectedAt ?? item.performedAt,
        performedByName: approval.rejectedBy
          ? getPerformerName(performerMap, approval.rejectedBy)
          : item.performedByName,
        performedByUserType: approval.rejectedBy
          ? getPerformerUserType(performerMap, approval.rejectedBy)
          : item.performedByUserType,
        rejectionActionType: approval.rejectionActionType ?? null,
        penaltyAmount: approval.penaltyAmount ?? null,
      };
    }

    if (approval.siteApprovedAt || meta.siteStatus === AttendanceApprovalStatus.APPROVED) {
      return {
        ...item,
        performedAt: approval.siteApprovedAt ?? item.performedAt,
        performedByName: approval.siteApprovedBy
          ? getPerformerName(performerMap, approval.siteApprovedBy)
          : item.performedByName,
        performedByUserType: approval.siteApprovedBy
          ? getPerformerUserType(performerMap, approval.siteApprovedBy)
          : item.performedByUserType,
        siteApprovedAt: approval.siteApprovedAt ?? null,
      };
    }

    const firstHistory = firstHistoryByRequestId.get(item.approvalRequestId);
    if (firstHistory && !item.performedAt) {
      return {
        ...item,
        performedAt: firstHistory.performedAt,
        performedByName: getPerformerName(
          performerMap,
          firstHistory.performedBy,
          item.performedByName ?? "Unknown"
        ),
        performedByUserType: getPerformerUserType(performerMap, firstHistory.performedBy),
      };
    }

    return item;
  };

  const existingRequestActions: ShiftActionConflict[] = approvals.map((approval, index) => {
    const performedAt =
      approval.rejectedAt ??
      approval.companyApprovedAt ??
      approval.siteApprovedAt ??
      approval.actualTime;
    const meta = hydrateApprovalActorStatuses(approval);
    const performerId =
      approval.rejectedBy ?? approval.companyApprovedBy ?? approval.siteApprovedBy;
    return {
      approvalRequestId: String(approval._id),
      requestLabel: requestOrdinalLabel(index),
      requestNumber: requestOrdinalNumber(index),
      actionLabel: formatApprovalRequestActionLabel({
        ...approval,
        companyStatus: meta.companyStatus,
        siteStatus: meta.siteStatus,
      }),
      performedByName: performerId ? getPerformerName(performerMap, performerId) : undefined,
      performedByUserType: performerId ? getPerformerUserType(performerMap, performerId) : null,
      performedAt,
      status: meta.companyStatus,
      companyStatus: meta.companyStatus,
      siteStatus: meta.siteStatus,
      type: approval.type,
      rejectionActionType: approval.rejectionActionType ?? null,
      penaltyAmount: approval.penaltyAmount ?? null,
      siteApprovedAt: approval.siteApprovedAt ?? null,
      companyApprovedAt: approval.companyApprovedAt ?? null,
      scheduledTime: approval.scheduledTime ?? null,
      actualTime: approval.actualTime ?? null,
      sourceModule: "attendance" as const,
    };
  });

  const attendanceDisplayable = existingRequestActions
    .filter((item, index) => {
      if (
        params.excludeApprovalRequestId &&
        item.approvalRequestId === String(params.excludeApprovalRequestId)
      ) {
        return false;
      }
      const approval = approvals[index];
      return (
        item.status === AttendanceApprovalStatus.APPROVED ||
        item.status === AttendanceApprovalStatus.REJECTED ||
        approval.siteApprovedAt ||
        approval.siteStatus === AttendanceApprovalStatus.APPROVED ||
        approval.siteStatus === AttendanceApprovalStatus.REJECTED ||
        approval.companyApprovedAt ||
        firstHistoryByRequestId.has(item.approvalRequestId)
      );
    })
    .map(enrichWithCompanyActionMeta);

  let selfieDisplayable: ShiftActionConflict[] = [];
  try {
    selfieDisplayable = await listSelfieExistingShiftActions({
      companyId: params.companyId,
      guardId: params.guardId,
      schedulingId: params.schedulingId,
      shiftDate: params.startOfDay,
      excludeReminderId: params.excludeSelfieReminderId,
    });
  } catch (error) {
    console.error("Failed to load selfie actions for shift context:", error);
  }

  const displayableExistingActions = renumberShiftActions([
    ...attendanceDisplayable,
    ...selfieDisplayable,
  ]);

  const scheduling = await Scheduling.findOne({
    _id: params.schedulingId,
  })
    .select("shiftId")
    .lean();

  let shiftName: string | undefined;
  if (scheduling?.shiftId) {
    const shift = await Shifting.findOne({ _id: scheduling.shiftId })
      .select("shiftName")
      .lean();
    shiftName = shift?.shiftName;
  }

  const warningMessageKey = displayableExistingActions.length
    ? displayableExistingActions.some(
        (item) => item.status === AttendanceApprovalStatus.APPROVED
      )
      ? "attendance.Shift_action_warning_single"
      : "attendance.Shift_action_warning_multiple"
    : null;

  return {
    guardId: String(params.guardId),
    guardName: params.guardName,
    shiftDate: params.startOfDay,
    shiftName,
    schedulingId: String(params.schedulingId),
    existingRequestActions,
    displayableExistingActions,
    warningMessageKey,
  };
}

export async function buildShiftActionContext(
  triggerApproval: mongoose.HydratedDocument<any>,
  startOfDay: Date,
  endOfDay: Date,
  options?: { guardName?: string; shiftWindow?: ShiftWindow | null }
): Promise<ShiftActionContext> {
  return buildShiftActionContextByKeys({
    guardId: triggerApproval.guardId,
    schedulingId: triggerApproval.schedulingId,
    companyId: triggerApproval.companyId,
    startOfDay,
    endOfDay,
    excludeApprovalRequestId: String(triggerApproval._id),
    guardName: options?.guardName,
    shiftWindow: options?.shiftWindow,
  });
}

function collapseToLatestHistoryPerTarget<
  T extends {
    _id: unknown;
    approvalRequestId?: unknown;
    performedAt: Date | string;
  }
>(entries: T[]): T[] {
  const latestByKey = new Map<string, T>();

  for (const entry of entries) {
    const key =
      entry.approvalRequestId != null
        ? `approval:${String(entry.approvalRequestId)}`
        : `row:${String(entry._id)}`;

    const existing = latestByKey.get(key);
    const entryTime = new Date(entry.performedAt).getTime();
    if (!existing || entryTime >= new Date(existing.performedAt).getTime()) {
      latestByKey.set(key, entry);
    }
  }

  return Array.from(latestByKey.values()).sort(
    (a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime()
  );
}

function buildRequestMetaById(
  approvals: Array<{ _id: unknown; type: number }>
): Map<string, { requestLabel: string; requestType: number; requestOrder: number }> {
  const requestMetaById = new Map<
    string,
    { requestLabel: string; requestType: number; requestOrder: number }
  >();
  approvals.forEach((approval, index) => {
    requestMetaById.set(String(approval._id), {
      requestLabel: requestOrdinalLabel(index),
      requestType: approval.type,
      requestOrder: index,
    });
  });
  return requestMetaById;
}

function enrichHistoryRow(
  row: {
    _id: unknown;
    approvalRequestId?: unknown;
    eventType?: number | null;
    performedBy: mongoose.Types.ObjectId;
    performedAt: Date | string;
    remark?: string | null;
    previousStatus?: number | null;
    newStatus?: number | null;
    previousRejectionActionType?: number | null;
    newRejectionActionType?: number | null;
    previousPenaltyAmount?: number | null;
    newPenaltyAmount?: number | null;
  },
  requestMetaById: Map<string, { requestLabel: string; requestType: number; requestOrder: number }>,
  performerMap: Map<string, PerformerInfo>
): ShiftActionHistoryEntry {
  const requestId = row.approvalRequestId ? String(row.approvalRequestId) : null;
  const meta = requestId ? requestMetaById.get(requestId) : undefined;
  return {
    ...row,
    _id: String(row._id),
    approvalRequestId: requestId,
    eventType: row.eventType ?? null,
    performedByName: getPerformerName(performerMap, row.performedBy),
    performedByUserType: getPerformerUserType(performerMap, row.performedBy),
    previousActionLabel: formatHistoryActionLabel(row, "previous"),
    newActionLabel: formatHistoryActionLabel(row, "new"),
    requestLabel: meta?.requestLabel ?? (requestId ? "req?" : "Shift"),
    requestType: meta?.requestType ?? null,
    requestOrder: meta?.requestOrder ?? 9999,
  };
}

export async function listShiftActionHistory(params: {
  guardId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  shiftDate: Date;
  endOfDay: Date;
  shiftWindow?: ShiftWindow | null;
  approvalRequestId?: string;
  fullTimeline?: boolean;
}) {
  const match: Record<string, unknown> = {
    guardId: params.guardId,
    schedulingId: params.schedulingId,
    shiftDate: params.shiftDate,
    isDeleted: 0,
  };
  if (params.approvalRequestId) {
    match.approvalRequestId = new mongoose.Types.ObjectId(params.approvalRequestId);
  }

  const rows = await AttendanceShiftActionHistory.find(match)
    .sort({ performedAt: params.fullTimeline ? 1 : -1 })
    .lean();

  const displayRows = params.fullTimeline ? rows : collapseToLatestHistoryPerTarget(rows);

  const approvals = await findShiftApprovalsForDay(
    params.guardId,
    params.schedulingId,
    params.companyId,
    params.shiftDate,
    params.endOfDay,
    params.shiftWindow
  );

  const requestMetaById = buildRequestMetaById(approvals);

  const performerIds = displayRows.map((row) => row.performedBy);
  const performerMap = await resolvePerformers(performerIds);

  const enriched = displayRows.map((row) =>
    enrichHistoryRow(row, requestMetaById, performerMap)
  );

  if (params.fullTimeline) {
    return enriched.sort(
      (a, b) => new Date(a.performedAt).getTime() - new Date(b.performedAt).getTime()
    );
  }

  if (params.approvalRequestId) {
    return enriched.sort(
      (a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime()
    );
  }

  return enriched.sort((a, b) => a.requestOrder - b.requestOrder);
}

function buildSyntheticRevokeHistoryEntry(
  approval: {
    _id: unknown;
    type: number;
    penaltyRevoked?: boolean | null;
    penaltyRevokedAt?: Date | null;
    penaltyRevokedBy?: mongoose.Types.ObjectId | null;
    penaltyRevokeReason?: string | null;
    revokeAttendanceAction?: "approve" | "keep_previous" | null;
    rejectionActionType?: number | null;
    penaltyAmount?: number | null;
  },
  requestMeta: { requestLabel: string; requestType: number; requestOrder: number },
  performerMap: Map<string, PerformerInfo>,
  persistedEntries: Pick<ShiftActionHistoryEntry, "eventType" | "newActionLabel">[]
): ShiftActionHistoryEntry | null {
  if (!approval.penaltyRevoked || !approval.penaltyRevokedAt) return null;

  const alreadyRecorded = persistedEntries.some(
    (entry) =>
      Number(entry.eventType) === AttendanceShiftHistoryEventType.ACTION_REVOKED ||
      entry.newActionLabel === "Revoked"
  );
  if (alreadyRecorded) return null;

  const approvalRequestId = String(approval._id);
  const followUp =
    approval.revokeAttendanceAction === "keep_previous"
      ? "Previous day action restored"
      : approval.revokeAttendanceAction === "approve"
        ? "Attendance approved after revoke"
        : null;
  const remarkParts = [approval.penaltyRevokeReason?.trim() || null, followUp].filter(Boolean);
  const row = {
    eventType: AttendanceShiftHistoryEventType.ACTION_REVOKED,
    previousStatus: AttendanceApprovalStatus.REJECTED,
    newStatus: null as number | null,
    previousRejectionActionType: approval.rejectionActionType ?? null,
    newRejectionActionType: null as number | null,
    previousPenaltyAmount: approval.penaltyAmount ?? null,
    newPenaltyAmount: null as number | null,
  };

  return {
    _id: `revoke-${approvalRequestId}`,
    approvalRequestId,
    eventType: AttendanceShiftHistoryEventType.ACTION_REVOKED,
    performedAt: approval.penaltyRevokedAt,
    performedBy: approval.penaltyRevokedBy,
    performedByName: getPerformerName(performerMap, approval.penaltyRevokedBy),
    performedByUserType: getPerformerUserType(performerMap, approval.penaltyRevokedBy),
    remark: remarkParts.length ? remarkParts.join(" · ") : null,
    ...row,
    previousActionLabel: formatHistoryActionLabel(row, "previous"),
    newActionLabel: formatHistoryActionLabel(row, "new"),
    requestLabel: requestMeta.requestLabel,
    requestType: requestMeta.requestType,
    requestOrder: requestMeta.requestOrder,
  };
}

function buildSyntheticSiteStepHistoryEntries(
  approval: {
    _id: unknown;
    type: number;
    siteStatus?: number | null;
    companyStatus?: number | null;
    siteApprovedBy?: mongoose.Types.ObjectId | null;
    siteApprovedAt?: Date | null;
    rejectedBy?: mongoose.Types.ObjectId | null;
    rejectedAt?: Date | null;
    rejectionReason?: string | null;
    rejectionActionType?: number | null;
    penaltyAmount?: number | null;
  },
  requestMeta: { requestLabel: string; requestType: number; requestOrder: number },
  performerMap: Map<string, PerformerInfo>,
  persistedEntries: Pick<ShiftActionHistoryEntry, "newStatus">[]
): ShiftActionHistoryEntry[] {
  const meta = hydrateApprovalActorStatuses(approval);
  const approvalRequestId = String(approval._id);
  const entries: ShiftActionHistoryEntry[] = [];
  const hasPersistedApprove = persistedEntries.some(
    (entry) => entry.newStatus === AttendanceApprovalStatus.APPROVED
  );
  const hasPersistedReject = persistedEntries.some(
    (entry) => entry.newStatus === AttendanceApprovalStatus.REJECTED
  );

  if (
    !hasPersistedApprove &&
    meta.siteStatus === AttendanceApprovalStatus.APPROVED &&
    approval.siteApprovedAt
  ) {
    const row = {
      previousStatus: AttendanceApprovalStatus.PENDING,
      newStatus: AttendanceApprovalStatus.APPROVED,
    };
    entries.push({
      _id: `site-approve-${approvalRequestId}`,
      approvalRequestId,
      performedAt: approval.siteApprovedAt,
      performedBy: approval.siteApprovedBy,
      performedByName: getPerformerName(performerMap, approval.siteApprovedBy),
      performedByUserType: getPerformerUserType(performerMap, approval.siteApprovedBy),
      remark: null,
      ...row,
      previousActionLabel: formatHistoryActionLabel(row, "previous"),
      newActionLabel: formatHistoryActionLabel(row, "new"),
      requestLabel: requestMeta.requestLabel,
      requestType: requestMeta.requestType,
      requestOrder: requestMeta.requestOrder,
    });
  }

  if (
    !hasPersistedReject &&
    meta.siteStatus === AttendanceApprovalStatus.REJECTED &&
    approval.rejectedAt &&
    approval.rejectionActionType != null
  ) {
    const row = {
      previousStatus: AttendanceApprovalStatus.PENDING,
      newStatus: AttendanceApprovalStatus.REJECTED,
      newRejectionActionType: approval.rejectionActionType,
      newPenaltyAmount: approval.penaltyAmount ?? null,
    };
    entries.push({
      _id: `site-reject-${approvalRequestId}`,
      approvalRequestId,
      performedAt: approval.rejectedAt,
      performedBy: approval.rejectedBy,
      performedByName: getPerformerName(performerMap, approval.rejectedBy),
      performedByUserType: getPerformerUserType(performerMap, approval.rejectedBy),
      remark: approval.rejectionReason ?? null,
      ...row,
      previousActionLabel: formatHistoryActionLabel(row, "previous"),
      newActionLabel: formatHistoryActionLabel(row, "new"),
      requestLabel: requestMeta.requestLabel,
      requestType: requestMeta.requestType,
      requestOrder: requestMeta.requestOrder,
    });
  }

  return entries;
}

function mergeHistoryEntries(
  persisted: ShiftActionHistoryEntry[],
  synthetic: ShiftActionHistoryEntry[]
): ShiftActionHistoryEntry[] {
  const merged = [...persisted];

  for (const entry of synthetic) {
    const entryTime = new Date(entry.performedAt).getTime();
    const duplicate = merged.some((existing) => {
      if (String(existing._id) === String(entry._id)) return true;
      const existingTime = new Date(existing.performedAt).getTime();
      return (
        Math.abs(existingTime - entryTime) < 1000 &&
        existing.newStatus === entry.newStatus &&
        (existing.newRejectionActionType ?? null) === (entry.newRejectionActionType ?? null)
      );
    });
    if (!duplicate) merged.push(entry);
  }

  return merged.sort(
    (a, b) => new Date(String(a.performedAt)).getTime() - new Date(String(b.performedAt)).getTime()
  );
}

export async function listShiftActionHistoryGroupedByRequest(params: {
  guardId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  shiftDate: Date;
  endOfDay: Date;
  shiftWindow?: ShiftWindow | null;
}): Promise<ShiftActionHistoryGroup[]> {
  const match = {
    guardId: params.guardId,
    schedulingId: params.schedulingId,
    shiftDate: params.shiftDate,
    isDeleted: 0,
  };

  const rows = await AttendanceShiftActionHistory.find(match)
    .sort({ performedAt: 1 })
    .lean();

  const approvals = await findShiftApprovalsForDay(
    params.guardId,
    params.schedulingId,
    params.companyId,
    params.shiftDate,
    params.endOfDay,
    params.shiftWindow
  );

  const requestMetaById = buildRequestMetaById(approvals);
  const performerIds: mongoose.Types.ObjectId[] = [
    ...rows.map((row) => row.performedBy),
    ...approvals.flatMap((approval) =>
      [
        approval.rejectedBy,
        approval.siteApprovedBy,
        approval.companyApprovedBy,
        (approval as any).penaltyRevokedBy,
      ].filter((id): id is mongoose.Types.ObjectId => id != null)
    ),
  ];
  const performerMap = await resolvePerformers(performerIds);
  const enrichedAll = rows.map((row) => enrichHistoryRow(row, requestMetaById, performerMap));

  return approvals.map((approval, index) => {
    const approvalRequestId = String(approval._id);
    const requestMeta = requestMetaById.get(approvalRequestId) ?? {
      requestLabel: requestOrdinalLabel(index),
      requestType: approval.type,
      requestOrder: index,
    };
    const persistedEntries = enrichedAll.filter(
      (entry) => entry.approvalRequestId === approvalRequestId
    );
    const syntheticSiteEntries = buildSyntheticSiteStepHistoryEntries(
      approval,
      requestMeta,
      performerMap,
      persistedEntries
    );
    const syntheticRevoke = buildSyntheticRevokeHistoryEntry(
      approval as any,
      requestMeta,
      performerMap,
      persistedEntries
    );
    const entries = mergeHistoryEntries(persistedEntries, [
      ...syntheticSiteEntries,
      ...(syntheticRevoke ? [syntheticRevoke] : []),
    ]);

    return {
      approvalRequestId,
      requestLabel: requestMeta.requestLabel,
      requestNumber: requestOrdinalNumber(index),
      requestType: approval.type,
      scheduledTime: approval.scheduledTime ?? null,
      actualTime: approval.actualTime ?? null,
      entries,
    };
  });
}

function formatHistoryActionLabel(
  row: {
    eventType?: number | null;
    previousStatus?: number | null;
    newStatus?: number | null;
    previousRejectionActionType?: number | null;
    newRejectionActionType?: number | null;
    previousPenaltyAmount?: number | null;
    newPenaltyAmount?: number | null;
  },
  which: "previous" | "new"
): string {
  if (which === "previous") {
    if (row.previousStatus === AttendanceApprovalStatus.APPROVED) return "Approved";
    if (row.previousRejectionActionType) {
      return formatRejectionActionLabel(row.previousRejectionActionType, row.previousPenaltyAmount);
    }
    if (row.previousStatus === AttendanceApprovalStatus.PENDING) return "Pending";
    return "—";
  }
  if (Number(row.eventType) === AttendanceShiftHistoryEventType.ACTION_REVOKED) {
    return "Revoked";
  }
  if (row.newStatus === AttendanceApprovalStatus.APPROVED) return "Approved";
  if (row.newRejectionActionType) {
    return formatRejectionActionLabel(row.newRejectionActionType, row.newPenaltyAmount);
  }
  if (row.newStatus === AttendanceApprovalStatus.REJECTED) return "Rejected";
  return "—";
}

