import moment from "moment-timezone";
import mongoose from "mongoose";
import { ManualEntryRequest, ManualEntryRequestDoc } from "../../models/manualEntryRequestModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { User } from "../../models/userModel";
import { ManualEntryActionType, ManualEntryRequestStatus, ManualEntrySource } from "../enum";
import { resolveAttendanceZone } from "./attendanceDateHelper";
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
};

export type ManualEntryHistoryItem = {
  _id: string;
  manualEntryRequestId: string;
  requestLabel: string;
  requestNumber: number;
  performedAt: Date;
  performedByName: string;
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

async function resolvePerformerNames(
  performerIds: Array<mongoose.Types.ObjectId | string | null | undefined>
): Promise<Map<string, string>> {
  const uniqueIds = [
    ...new Set(
      performerIds
        .filter(Boolean)
        .map((id) => String(id))
    ),
  ];
  if (!uniqueIds.length) return new Map();

  const users = await User.find({ _id: { $in: uniqueIds } }).select("name").lean();
  const map = new Map<string, string>();
  for (const user of users) {
    map.set(String(user._id), user.name ?? "Unknown");
  }
  return map;
}

function resolveManualEntryRequestPerformedMeta(
  request: ManualEntryRequestDoc,
  performerMap: Map<string, string>,
  status: ManualEntryRequestStatus
): { performedByName?: string; performedAt?: Date } {
  if (request.rejectedAt) {
    return {
      performedAt: request.rejectedAt,
      performedByName: performerMap.get(String(request.rejectedBy)) ?? "Company",
    };
  }

  if (request.appliedAt) {
    return {
      performedAt: request.appliedAt,
      performedByName: performerMap.get(String(request.appliedBy)) ?? "Company",
    };
  }

  if (status === ManualEntryRequestStatus.CANCELLED) {
    return {
      performedAt: request.updatedAt ?? request.createdAt,
      performedByName: performerMap.get(String(request.requestedBy)) ?? "Site",
    };
  }

  return {
    performedAt: request.createdAt,
    performedByName: performerMap.get(String(request.requestedBy)) ?? "Site",
  };
}

type SupersededByMeta = {
  supersededByRequestId: string;
  supersededByRequestNumber: number;
  supersededByRequestLabel: string;
  performedAt?: Date;
  performedByName?: string;
};

function resolveSupersededByMeta(
  request: ManualEntryRequestDoc,
  requests: ManualEntryRequestDoc[],
  latestAppliedRequest: ManualEntryRequestDoc | undefined,
  performerMap: Map<string, string>,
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
    performedByName: performerMap.get(String(latestAppliedRequest.appliedBy)) ?? "Company",
  };
}

function buildHistoryEntriesForRequest(
  request: ManualEntryRequestDoc,
  index: number,
  performerMap: Map<string, string>,
  supersededBy?: SupersededByMeta
): ManualEntryHistoryItem[] {
  const requestId = getManualEntryRequestId(request);
  const requestLabel = requestOrdinalLabel(index);
  const requestNumber = index + 1;
  const siteActionLabel = formatManualEntryActionTypeOnly(request);
  const entries: ManualEntryHistoryItem[] = [];

  const submitLabel =
    request.source === ManualEntrySource.COMPANY_DIRECT
      ? `Company applied · ${siteActionLabel}`
      : `Site requested · ${siteActionLabel}`;

  entries.push({
    _id: `${requestId}-submitted`,
    manualEntryRequestId: requestId,
    requestLabel,
    requestNumber,
    performedAt: request.createdAt ?? new Date(),
    performedByName: performerMap.get(String(request.requestedBy)) ?? "Unknown",
    previousActionLabel: "—",
    newActionLabel: submitLabel,
  });

  if (request.source === ManualEntrySource.COMPANY_DIRECT) {
    return entries;
  }

  if (request.status === ManualEntryRequestStatus.APPLIED && request.appliedAt) {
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
      performedByName: performerMap.get(String(request.appliedBy)) ?? "Company",
      previousActionLabel: `Pending · ${siteActionLabel}`,
      newActionLabel: `Applied · ${appliedLabel}`,
    });
  } else if (request.status === ManualEntryRequestStatus.REJECTED && request.rejectedAt) {
    entries.push({
      _id: `${requestId}-rejected`,
      manualEntryRequestId: requestId,
      requestLabel,
      requestNumber,
      performedAt: request.rejectedAt,
      performedByName: performerMap.get(String(request.rejectedBy)) ?? "Company",
      previousActionLabel: `Pending · ${siteActionLabel}`,
      newActionLabel: "Rejected",
      remark: request.rejectionReason ?? null,
    });
  } else if (request.status === ManualEntryRequestStatus.CANCELLED) {
    entries.push({
      _id: `${requestId}-cancelled`,
      manualEntryRequestId: requestId,
      requestLabel,
      requestNumber,
      performedAt: request.updatedAt ?? request.createdAt ?? new Date(),
      performedByName: performerMap.get(String(request.requestedBy)) ?? "Site",
      previousActionLabel: `Pending · ${siteActionLabel}`,
      newActionLabel: "Cancelled",
    });
  }

  if (supersededBy) {
    const previousLabel =
      entries.length > 0 ? entries[entries.length - 1].newActionLabel : siteActionLabel;
    entries.push({
      _id: `${requestId}-superseded`,
      manualEntryRequestId: requestId,
      requestLabel,
      requestNumber,
      performedAt: supersededBy.performedAt ?? request.updatedAt ?? request.appliedAt ?? new Date(),
      performedByName: supersededBy.performedByName ?? "Company",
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
  performerMap: Map<string, string>,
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
    .filter((request) => Boolean(request.appliedAt))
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

  const performerMap = await resolvePerformerNames(
    requests.flatMap((request) => [request.requestedBy, request.appliedBy, request.rejectedBy])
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
