import moment from "moment-timezone";
import mongoose from "mongoose";
import { ManualEntryRequest, ManualEntryRequestDoc } from "../../models/manualEntryRequestModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { User } from "../../models/userModel";
import { ManualEntryActionType, ManualEntryRequestStatus, ManualEntrySource } from "../enum";
import { resolveAttendanceZone } from "./attendanceDateHelper";
import {
  buildShiftActionContextByKeys,
  type ShiftActionContext,
} from "./attendanceShiftActionHistoryHelper";
import { getCompanyAttendanceTimezone } from "./userHelper";
import { formatAppCurrency } from "../constants/currencyConstants";

type ManualEntryRequestRecord = ManualEntryRequestDoc & {
  _id: mongoose.Types.ObjectId;
};

const getManualEntryRequestId = (request: ManualEntryRequestDoc): string =>
  String((request as ManualEntryRequestRecord)._id);

export type ManualEntryShiftRequestAction = {
  requestId: string;
  requestLabel: string;
  requestNumber: number;
  actionType: ManualEntryActionType | null;
  actionLabel: string;
  status: ManualEntryRequestStatus;
  displayStatus: ManualEntryRequestStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  penaltyAmount?: number | null;
  createdAt?: Date;
  performedByName?: string;
  performedByUserType?: number | null;
  performedAt?: Date;
  supersededByRequestId?: string;
  supersededByRequestNumber?: number;
  supersededByRequestLabel?: string;
};

export type ManualEntryShiftContext = {
  guardId: string;
  guardName?: string;
  shiftDate: Date;
  shiftName?: string;
  schedulingId: string;
  dayRequests: ManualEntryShiftRequestAction[];
  displayableExistingActions: ManualEntryShiftRequestAction[];
  requestActionHistory?: ManualEntryHistoryItem[];
  shiftActionHistoryByRequest?: ManualEntryHistoryGroup[];
  /** Late CI / early CO + missed selfie Existing Actions for the same shift day. */
  attendanceShiftContext?: ShiftActionContext | null;
};

export type ManualEntryHistoryItem = {
  _id: string;
  manualEntryRequestId: string;
  requestLabel: string;
  requestNumber: number;
  performedAt: Date;
  performedByName: string;
  performedByUserType?: number | null;
  previousActionLabel: string;
  newActionLabel: string;
  remark?: string | null;
  supersededByRequestNumber?: number;
  supersededByRequestLabel?: string;
};

export type ManualEntryHistoryGroup = {
  manualEntryRequestId: string;
  requestLabel: string;
  requestNumber: number;
  actionType: ManualEntryActionType | null;
  status: ManualEntryRequestStatus;
  displayStatus: ManualEntryRequestStatus;
  supersededByRequestId?: string;
  supersededByRequestNumber?: number;
  supersededByRequestLabel?: string;
  entries: ManualEntryHistoryItem[];
};

function requestOrdinalLabel(index: number): string {
  return `Request ${index + 1}`;
}

export function formatManualEntryRequestActionLabel(request: {
  actionType?: ManualEntryActionType | null;
  status?: ManualEntryRequestStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  penaltyAmount?: number | null;
  appliedActionType?: ManualEntryActionType | null;
  appliedPenaltyAmount?: number | null;
}): string {
  const actionType =
    request.status === ManualEntryRequestStatus.APPLIED
      ? request.appliedActionType ?? request.actionType
      : request.actionType;

  if (!actionType) return "Pending";

  let label = "Unknown";
  switch (actionType) {
    case ManualEntryActionType.PENALTY_DEDUCTION:
      label = "Penalty";
      break;
    case ManualEntryActionType.HALF_DAY:
      label = "Half Day";
      break;
    case ManualEntryActionType.ABSENT:
      label = "Absent";
      break;
    case ManualEntryActionType.DELETE_ATTENDANCE:
      label = "Delete Attendance";
      break;
    case ManualEntryActionType.EDIT_ATTENDANCE:
      label = "Edit Attendance";
      break;
    default:
      label = "Unknown";
  }

  const penaltyAmount =
    request.status === ManualEntryRequestStatus.APPLIED
      ? request.appliedPenaltyAmount ?? request.penaltyAmount
      : request.penaltyAmount;

  if (actionType === ManualEntryActionType.PENALTY_DEDUCTION && penaltyAmount) {
    label += ` ${formatAppCurrency(penaltyAmount)}`;
  }

  const checkIn = request.checkInTime?.trim() || "";
  const checkOut = request.checkOutTime?.trim() || "";
  if (
    actionType !== ManualEntryActionType.ABSENT &&
    actionType !== ManualEntryActionType.DELETE_ATTENDANCE &&
    checkIn &&
    checkOut
  ) {
    label += ` · ${checkIn} - ${checkOut}`;
  }

  if (request.status === ManualEntryRequestStatus.PENDING) {
    label += " (Pending)";
  } else if (request.status === ManualEntryRequestStatus.APPLIED) {
    label += " (Applied)";
  } else if (request.status === ManualEntryRequestStatus.REJECTED) {
    label += " (Rejected)";
  } else if (request.status === ManualEntryRequestStatus.CANCELLED) {
    label += " (Cancelled)";
  } else if (request.status === ManualEntryRequestStatus.SUPERSEDED) {
    label += " (Replaced)";
  }

  return label;
}

function formatManualEntryActionTypeOnly(request: {
  actionType?: ManualEntryActionType | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  penaltyAmount?: number | null;
  appliedActionType?: ManualEntryActionType | null;
  appliedCheckInTime?: string | null;
  appliedCheckOutTime?: string | null;
  appliedPenaltyAmount?: number | null;
  useAppliedFields?: boolean;
}): string {
  const actionType = request.useAppliedFields
    ? request.appliedActionType ?? request.actionType
    : request.actionType;

  if (!actionType) return "Manual entry";

  let label = "Unknown";
  switch (actionType) {
    case ManualEntryActionType.PENALTY_DEDUCTION:
      label = "Penalty";
      break;
    case ManualEntryActionType.HALF_DAY:
      label = "Half Day";
      break;
    case ManualEntryActionType.ABSENT:
      label = "Absent";
      break;
    case ManualEntryActionType.DELETE_ATTENDANCE:
      label = "Delete Attendance";
      break;
    case ManualEntryActionType.EDIT_ATTENDANCE:
      label = "Edit Attendance";
      break;
    default:
      label = "Unknown";
  }

  const penaltyAmount = request.useAppliedFields
    ? request.appliedPenaltyAmount ?? request.penaltyAmount
    : request.penaltyAmount;

  if (actionType === ManualEntryActionType.PENALTY_DEDUCTION && penaltyAmount) {
    label += ` ${formatAppCurrency(penaltyAmount)}`;
  }

  const checkIn = (request.useAppliedFields
    ? request.appliedCheckInTime ?? request.checkInTime
    : request.checkInTime)?.trim() || "";
  const checkOut = (request.useAppliedFields
    ? request.appliedCheckOutTime ?? request.checkOutTime
    : request.checkOutTime)?.trim() || "";

  if (
    actionType !== ManualEntryActionType.ABSENT &&
    actionType !== ManualEntryActionType.DELETE_ATTENDANCE &&
    checkIn &&
    checkOut
  ) {
    label += ` · ${checkIn} - ${checkOut}`;
  }

  return label;
}

type PerformerInfo = { name: string; userType?: number | null };

async function resolvePerformers(
  performerIds: Array<mongoose.Types.ObjectId | string | null | undefined>
): Promise<Map<string, PerformerInfo>> {
  const uniqueIds = [
    ...new Set(
      performerIds
        .filter(Boolean)
        .map((id) => String(id))
    ),
  ];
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

function resolveManualEntryRequestPerformedMeta(
  request: ManualEntryRequestDoc,
  performerMap: Map<string, PerformerInfo>,
  status: ManualEntryRequestStatus
): { performedByName?: string; performedByUserType?: number | null; performedAt?: Date } {
  if (status === ManualEntryRequestStatus.REVOKED) {
    const revokedById = request.revokedBy ?? request.appliedBy;
    return {
      performedAt: request.revokedAt ?? request.updatedAt ?? request.appliedAt ?? request.createdAt,
      performedByName: getPerformerName(performerMap, revokedById, "Company"),
      performedByUserType: getPerformerUserType(performerMap, revokedById),
    };
  }

  if (request.rejectedAt) {
    return {
      performedAt: request.rejectedAt,
      performedByName: getPerformerName(performerMap, request.rejectedBy, "Company"),
      performedByUserType: getPerformerUserType(performerMap, request.rejectedBy),
    };
  }

  if (request.appliedAt) {
    return {
      performedAt: request.appliedAt,
      performedByName: getPerformerName(performerMap, request.appliedBy, "Company"),
      performedByUserType: getPerformerUserType(performerMap, request.appliedBy),
    };
  }

  if (status === ManualEntryRequestStatus.CANCELLED) {
    return {
      performedAt: request.updatedAt ?? request.createdAt,
      performedByName: getPerformerName(performerMap, request.requestedBy, "Site"),
      performedByUserType: getPerformerUserType(performerMap, request.requestedBy),
    };
  }

  return {
    performedAt: request.createdAt,
    performedByName: getPerformerName(performerMap, request.requestedBy, "Site"),
    performedByUserType: getPerformerUserType(performerMap, request.requestedBy),
  };
}

type SupersededByMeta = {
  supersededByRequestId: string;
  supersededByRequestNumber: number;
  supersededByRequestLabel: string;
  performedAt?: Date;
  performedByName?: string;
  performedByUserType?: number | null;
};

function resolveSupersededByMeta(
  request: ManualEntryRequestDoc,
  requests: ManualEntryRequestDoc[],
  latestAppliedRequest: ManualEntryRequestDoc | undefined,
  performerMap: Map<string, PerformerInfo>,
  resolveDisplayStatus?: (request: ManualEntryRequestDoc) => ManualEntryRequestStatus
): SupersededByMeta | undefined {
  if (!resolveDisplayStatus || !latestAppliedRequest) return undefined;
  if (resolveDisplayStatus(request) !== ManualEntryRequestStatus.SUPERSEDED) return undefined;
  if (String(getManualEntryRequestId(request)) === String(getManualEntryRequestId(latestAppliedRequest))) return undefined;

  const supersedingIndex = requests.findIndex(
    (item) => String(getManualEntryRequestId(item)) === String(getManualEntryRequestId(latestAppliedRequest))
  );
  if (supersedingIndex < 0) return undefined;

  return {
    supersededByRequestId: String(getManualEntryRequestId(latestAppliedRequest)),
    supersededByRequestNumber: supersedingIndex + 1,
    supersededByRequestLabel: requestOrdinalLabel(supersedingIndex),
    performedAt: latestAppliedRequest.appliedAt ?? latestAppliedRequest.updatedAt,
    performedByName: getPerformerName(performerMap, latestAppliedRequest.appliedBy, "Company"),
    performedByUserType: getPerformerUserType(performerMap, latestAppliedRequest.appliedBy),
  };
}

function buildHistoryEntriesForRequest(
  request: ManualEntryRequestDoc,
  index: number,
  performerMap: Map<string, PerformerInfo>,
  supersededBy?: SupersededByMeta
): ManualEntryHistoryItem[] {
  const requestId = getManualEntryRequestId(request);
  const requestLabel = requestOrdinalLabel(index);
  const requestNumber = index + 1;
  const actionLabel = formatManualEntryActionTypeOnly(request);
  const status = Number(request.status);
  const entries: ManualEntryHistoryItem[] = [];

  const submitLabel =
    request.source === ManualEntrySource.COMPANY_DIRECT
      ? `Company applied: ${actionLabel}`
      : `Site submitted: ${actionLabel}`;

  entries.push({
    _id: `${requestId}-submitted`,
    manualEntryRequestId: requestId,
    requestLabel,
    requestNumber,
    performedAt: request.createdAt ?? new Date(),
    performedByName: getPerformerName(performerMap, request.requestedBy),
    performedByUserType: getPerformerUserType(performerMap, request.requestedBy),
    previousActionLabel: "—",
    newActionLabel: submitLabel,
  });

  if (request.source !== ManualEntrySource.COMPANY_DIRECT) {
    // Applied or later revoked: keep the company-approval step in history.
    if (
      (status === ManualEntryRequestStatus.APPLIED ||
        status === ManualEntryRequestStatus.REVOKED ||
        status === ManualEntryRequestStatus.SUPERSEDED) &&
      request.appliedAt
    ) {
      const appliedLabel = formatManualEntryActionTypeOnly({
        actionType: request.actionType,
        appliedActionType: request.appliedActionType,
        checkInTime: request.checkInTime,
        checkOutTime: request.checkOutTime,
        penaltyAmount: request.penaltyAmount,
        appliedCheckInTime: request.appliedCheckInTime,
        appliedCheckOutTime: request.appliedCheckOutTime,
        appliedPenaltyAmount: request.appliedPenaltyAmount,
        useAppliedFields: true,
      });
      entries.push({
        _id: `${requestId}-applied`,
        manualEntryRequestId: requestId,
        requestLabel,
        requestNumber,
        performedAt: request.appliedAt,
        performedByName: getPerformerName(performerMap, request.appliedBy, "Company"),
        performedByUserType: getPerformerUserType(performerMap, request.appliedBy),
        previousActionLabel: "Waiting for company approval",
        newActionLabel: `Company approved: ${appliedLabel}`,
      });
    } else if (status === ManualEntryRequestStatus.REJECTED && request.rejectedAt) {
      entries.push({
        _id: `${requestId}-rejected`,
        manualEntryRequestId: requestId,
        requestLabel,
        requestNumber,
        performedAt: request.rejectedAt,
        performedByName: getPerformerName(performerMap, request.rejectedBy, "Company"),
        performedByUserType: getPerformerUserType(performerMap, request.rejectedBy),
        previousActionLabel: "Waiting for company approval",
        newActionLabel: "Company rejected",
        remark: request.rejectionReason ?? null,
      });
    } else if (status === ManualEntryRequestStatus.CANCELLED) {
      entries.push({
        _id: `${requestId}-cancelled`,
        manualEntryRequestId: requestId,
        requestLabel,
        requestNumber,
        performedAt: request.updatedAt ?? request.createdAt ?? new Date(),
        performedByName: getPerformerName(performerMap, request.requestedBy, "Site"),
        performedByUserType: getPerformerUserType(performerMap, request.requestedBy),
        previousActionLabel: "Waiting for company approval",
        newActionLabel: "Cancelled by site",
      });
    }
  }

  if (status === ManualEntryRequestStatus.REVOKED) {
    const previousLabel =
      entries.length > 0 ? entries[entries.length - 1].newActionLabel : actionLabel;
    const revokeFollowUp =
      request.revokeAttendanceAction === "keep_previous"
        ? " (kept previous attendance action)"
        : request.revokeAttendanceAction === "approve"
          ? " (approved attendance)"
          : "";
    // Prefer dedicated revoke fields; fall back for rows revoked before those fields existed.
    const revokedById = request.revokedBy ?? request.appliedBy;
    const revokedAt =
      request.revokedAt ?? request.updatedAt ?? request.appliedAt ?? new Date();
    const revokeRemark =
      request.revokeReason ??
      (request.revokedAt ? null : request.reason) ??
      null;
    entries.push({
      _id: `${requestId}-revoked`,
      manualEntryRequestId: requestId,
      requestLabel,
      requestNumber,
      performedAt: revokedAt,
      performedByName: getPerformerName(performerMap, revokedById, "Company"),
      performedByUserType: getPerformerUserType(performerMap, revokedById),
      previousActionLabel: previousLabel,
      newActionLabel: `Company revoked penalty${revokeFollowUp}`,
      remark: revokeRemark,
    });
  }

  if (supersededBy) {
    const previousLabel =
      entries.length > 0 ? entries[entries.length - 1].newActionLabel : actionLabel;
    entries.push({
      _id: `${requestId}-superseded`,
      manualEntryRequestId: requestId,
      requestLabel,
      requestNumber,
      performedAt: supersededBy.performedAt ?? request.updatedAt ?? request.appliedAt ?? new Date(),
      performedByName: supersededBy.performedByName ?? "Company",
      performedByUserType: supersededBy.performedByUserType ?? null,
      previousActionLabel: previousLabel,
      newActionLabel: "Replaced",
      supersededByRequestNumber: supersededBy.supersededByRequestNumber,
      supersededByRequestLabel: supersededBy.supersededByRequestLabel,
    });
  }

  return entries;
}

function buildManualEntryHistoryFromRequests(
  requests: ManualEntryRequestDoc[],
  performerMap: Map<string, PerformerInfo>,
  triggerRequestId?: string,
  resolveDisplayStatus?: (request: ManualEntryRequestDoc) => ManualEntryRequestStatus,
  normalizeRequestStatus?: (request: ManualEntryRequestDoc) => ManualEntryRequestStatus,
  latestAppliedRequest?: ManualEntryRequestDoc
): {
  requestActionHistory: ManualEntryHistoryItem[];
  shiftActionHistoryByRequest: ManualEntryHistoryGroup[];
} {
  const shiftActionHistoryByRequest: ManualEntryHistoryGroup[] = requests.map((request, index) => {
    const requestId = getManualEntryRequestId(request);
    const status = normalizeRequestStatus?.(request) ?? ManualEntryRequestStatus.PENDING;
    const displayStatus = resolveDisplayStatus?.(request) ?? status;
    const supersededBy = resolveSupersededByMeta(
      request,
      requests,
      latestAppliedRequest,
      performerMap,
      resolveDisplayStatus
    );

    return {
      manualEntryRequestId: requestId,
      requestLabel: requestOrdinalLabel(index),
      requestNumber: index + 1,
      actionType: request.actionType ?? null,
      status,
      displayStatus,
      supersededByRequestId: supersededBy?.supersededByRequestId,
      supersededByRequestNumber: supersededBy?.supersededByRequestNumber,
      supersededByRequestLabel: supersededBy?.supersededByRequestLabel,
      entries: buildHistoryEntriesForRequest(request, index, performerMap, supersededBy),
    };
  });

  const allEntries = shiftActionHistoryByRequest.flatMap((group) => group.entries);
  const requestActionHistory = triggerRequestId
    ? allEntries.filter((entry) => entry.manualEntryRequestId === triggerRequestId)
    : allEntries;

  return {
    requestActionHistory: requestActionHistory.sort(
      (a, b) => new Date(a.performedAt).getTime() - new Date(b.performedAt).getTime()
    ),
    shiftActionHistoryByRequest,
  };
}

export async function findManualEntryRequestsForShiftDay(params: {
  guardId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  startOfDay: Date;
  endOfDay: Date;
}) {
  return ManualEntryRequest.find({
    guardId: params.guardId,
    companyId: params.companyId,
    schedulingId: params.schedulingId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
  }).sort({ createdAt: 1 });
}

export async function buildManualEntryShiftContextForDay(params: {
  guardId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  date: string | Date;
  guardName?: string;
  triggerRequestId?: string;
}): Promise<ManualEntryShiftContext> {
  const companyTz = await getCompanyAttendanceTimezone(String(params.companyId));
  const zone = resolveAttendanceZone(companyTz);
  const baseDateStr = moment(params.date).format("YYYY-MM-DD");
  const startOfDay = moment.tz(baseDateStr, zone).startOf("day").toDate();
  const endOfDay = moment.tz(baseDateStr, zone).endOf("day").toDate();

  const requests = await findManualEntryRequestsForShiftDay({
    guardId: params.guardId,
    companyId: params.companyId,
    schedulingId: params.schedulingId,
    startOfDay,
    endOfDay,
  });

  const guard =
    params.guardName != null
      ? { name: params.guardName }
      : await User.findById(params.guardId).select("name").lean();

  const scheduling = await Scheduling.findOne({
    _id: params.schedulingId,
    isDeleted: 0,
  })
    .select("shiftId")
    .lean();

  let shiftName: string | undefined;
  if (scheduling?.shiftId) {
    const shift = await Shifting.findOne({ _id: scheduling.shiftId, isDeleted: 0 })
      .select("shiftName")
      .lean();
    shiftName = shift?.shiftName;
  }

  const latestAppliedRequest = [...requests]
    .filter(
      (request) =>
        Number(request.status) === ManualEntryRequestStatus.APPLIED && Boolean(request.appliedAt)
    )
    .sort((a, b) => {
      const appliedDiff =
        new Date(b.appliedAt ?? 0).getTime() - new Date(a.appliedAt ?? 0).getTime();
      if (appliedDiff !== 0) return appliedDiff;
      return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
    })[0];

  const normalizeRequestStatus = (request: ManualEntryRequestDoc): ManualEntryRequestStatus => {
    const statusValue = Number((request as { status?: number }).status);
    if (statusValue === ManualEntryRequestStatus.PENDING) return ManualEntryRequestStatus.PENDING;
    if (statusValue === ManualEntryRequestStatus.APPLIED) return ManualEntryRequestStatus.APPLIED;
    if (statusValue === ManualEntryRequestStatus.REJECTED) return ManualEntryRequestStatus.REJECTED;
    if (statusValue === ManualEntryRequestStatus.CANCELLED) return ManualEntryRequestStatus.CANCELLED;
    if (statusValue === ManualEntryRequestStatus.SUPERSEDED) return ManualEntryRequestStatus.SUPERSEDED;
    if (statusValue === ManualEntryRequestStatus.REVOKED) return ManualEntryRequestStatus.REVOKED;
    return ManualEntryRequestStatus.PENDING;
  };

  const resolveDisplayStatus = (request: ManualEntryRequestDoc): ManualEntryRequestStatus => {
    const status = normalizeRequestStatus(request);

    if (status === ManualEntryRequestStatus.CANCELLED) {
      return ManualEntryRequestStatus.CANCELLED;
    }

    if (status === ManualEntryRequestStatus.REJECTED) {
      return ManualEntryRequestStatus.REJECTED;
    }

    if (status === ManualEntryRequestStatus.REVOKED) {
      return ManualEntryRequestStatus.REVOKED;
    }

    if (status === ManualEntryRequestStatus.PENDING && !request.appliedAt) {
      return ManualEntryRequestStatus.PENDING;
    }

    if (status === ManualEntryRequestStatus.SUPERSEDED) {
      return ManualEntryRequestStatus.SUPERSEDED;
    }

    if (
      request.appliedAt &&
      latestAppliedRequest &&
      String(getManualEntryRequestId(request)) !== String(getManualEntryRequestId(latestAppliedRequest))
    ) {
      return ManualEntryRequestStatus.SUPERSEDED;
    }

    if (request.appliedAt || status === ManualEntryRequestStatus.APPLIED) {
      return ManualEntryRequestStatus.APPLIED;
    }

    return status;
  };

  const performerMap = await resolvePerformers(
    requests.flatMap((request) => [
      request.requestedBy,
      request.appliedBy,
      request.rejectedBy,
      request.revokedBy,
    ])
  );

  const dayRequests: ManualEntryShiftRequestAction[] = requests.map((request, index) => {
    const displayStatus = resolveDisplayStatus(request);
    const status = normalizeRequestStatus(request);
    const isApplied = displayStatus === ManualEntryRequestStatus.APPLIED;
    const actionType = isApplied
      ? request.appliedActionType ?? request.actionType
      : request.actionType;
    const checkInTime = isApplied
      ? request.appliedCheckInTime ?? request.checkInTime
      : request.checkInTime;
    const checkOutTime = isApplied
      ? request.appliedCheckOutTime ?? request.checkOutTime
      : request.checkOutTime;
    const penaltyAmount = isApplied
      ? request.appliedPenaltyAmount ?? request.penaltyAmount
      : request.penaltyAmount;
    const performedMeta = resolveManualEntryRequestPerformedMeta(request, performerMap, status);
    const supersededBy = resolveSupersededByMeta(
      request,
      requests,
      latestAppliedRequest,
      performerMap,
      resolveDisplayStatus
    );

    return {
      requestId: getManualEntryRequestId(request),
      requestLabel: requestOrdinalLabel(index),
      requestNumber: index + 1,
      actionType: actionType ?? null,
      actionLabel: formatManualEntryRequestActionLabel(request),
      status: request.status,
      displayStatus,
      checkInTime: checkInTime ?? null,
      checkOutTime: checkOutTime ?? null,
      penaltyAmount: penaltyAmount ?? null,
      createdAt: request.createdAt,
      performedByName: performedMeta.performedByName,
      performedByUserType: performedMeta.performedByUserType,
      performedAt: performedMeta.performedAt,
      supersededByRequestId: supersededBy?.supersededByRequestId,
      supersededByRequestNumber: supersededBy?.supersededByRequestNumber,
      supersededByRequestLabel: supersededBy?.supersededByRequestLabel,
    };
  });

  const displayableExistingActions = params.triggerRequestId
    ? dayRequests.filter((item) => item.requestId !== params.triggerRequestId)
    : dayRequests;

  const history = buildManualEntryHistoryFromRequests(
    requests,
    performerMap,
    params.triggerRequestId,
    resolveDisplayStatus,
    normalizeRequestStatus,
    latestAppliedRequest
  );

  let attendanceShiftContext: ShiftActionContext | null = null;
  try {
    attendanceShiftContext = await buildShiftActionContextByKeys({
      guardId: params.guardId,
      schedulingId: params.schedulingId,
      companyId: params.companyId,
      startOfDay,
      endOfDay,
      guardName: guard?.name,
    });
  } catch (error) {
    console.error("Failed to load attendance/selfie actions for manual entry:", error);
  }

  return {
    guardId: String(params.guardId),
    guardName: guard?.name,
    shiftDate: startOfDay,
    shiftName,
    schedulingId: String(params.schedulingId),
    dayRequests,
    displayableExistingActions,
    requestActionHistory: history.requestActionHistory,
    shiftActionHistoryByRequest: history.shiftActionHistoryByRequest,
    attendanceShiftContext,
  };
}

export async function buildManualEntryShiftContext(
  triggerRequest: Pick<
    ManualEntryRequestRecord,
    "_id" | "guardId" | "companyId" | "schedulingId" | "date"
  >,
  options?: { guardName?: string }
): Promise<ManualEntryShiftContext> {
  return buildManualEntryShiftContextForDay({
    guardId: triggerRequest.guardId,
    companyId: triggerRequest.companyId,
    schedulingId: triggerRequest.schedulingId,
    date: triggerRequest.date,
    guardName: options?.guardName,
    triggerRequestId: String(triggerRequest._id),
  });
}
