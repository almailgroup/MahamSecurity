import mongoose from "mongoose";
import { SelfieReminderActionHistory } from "../../models/selfieReminderActionHistoryModel";
import { User } from "../../models/userModel";
import {
  SelfieReminderHistoryEventType,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
} from "../enum";

export type SelfieReminderActionHistoryEntry = {
  _id: string;
  selfieReminderId: string;
  eventType: number;
  previousDecision: number | null;
  newDecision: number | null;
  previousReviewAction: number | null;
  newReviewAction: number | null;
  previousPenaltyAmount: number | null;
  newPenaltyAmount: number | null;
  remark: string | null;
  performedBy: string | null;
  performedByName: string | null;
  performedAt: Date;
};

export async function recordSelfieReminderActionHistory(params: {
  companyId: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  siteManagementId?: mongoose.Types.ObjectId | string | null;
  schedulingId?: mongoose.Types.ObjectId | string | null;
  shiftDate: Date;
  selfieReminderId: mongoose.Types.ObjectId | string;
  eventType: SelfieReminderHistoryEventType;
  previousDecision?: SelfieReminderReviewDecision | null;
  newDecision?: SelfieReminderReviewDecision | null;
  previousReviewAction?: SelfieReminderReviewAction | null;
  newReviewAction?: SelfieReminderReviewAction | null;
  previousPenaltyAmount?: number | null;
  newPenaltyAmount?: number | null;
  remark?: string | null;
  performedBy: mongoose.Types.ObjectId | string;
  performedAt?: Date;
}) {
  return SelfieReminderActionHistory.create({
    companyId: params.companyId,
    guardId: params.guardId,
    siteManagementId: params.siteManagementId ?? null,
    schedulingId: params.schedulingId ?? null,
    shiftDate: params.shiftDate,
    selfieReminderId: params.selfieReminderId,
    eventType: params.eventType,
    previousDecision: params.previousDecision ?? null,
    newDecision: params.newDecision ?? null,
    previousReviewAction: params.previousReviewAction ?? null,
    newReviewAction: params.newReviewAction ?? null,
    previousPenaltyAmount: params.previousPenaltyAmount ?? null,
    newPenaltyAmount: params.newPenaltyAmount ?? null,
    remark: params.remark ?? null,
    performedBy: params.performedBy,
    performedAt: params.performedAt ?? new Date(),
    isDeleted: 0,
  });
}

const mapHistoryRows = async (
  rows: Array<Record<string, any>>
): Promise<SelfieReminderActionHistoryEntry[]> => {
  const actorIds = [
    ...new Set(rows.map((row) => String(row.performedBy)).filter(Boolean)),
  ];
  const actors = actorIds.length
    ? await User.find({ _id: { $in: actorIds } })
        .select("_id name")
        .lean()
    : [];
  const actorNameById = new Map(actors.map((a) => [String(a._id), a.name ?? null]));

  return rows.map((row) => ({
    _id: String(row._id),
    selfieReminderId: String(row.selfieReminderId),
    eventType: Number(row.eventType),
    previousDecision:
      row.previousDecision != null ? Number(row.previousDecision) : null,
    newDecision: row.newDecision != null ? Number(row.newDecision) : null,
    previousReviewAction:
      row.previousReviewAction != null ? Number(row.previousReviewAction) : null,
    newReviewAction:
      row.newReviewAction != null ? Number(row.newReviewAction) : null,
    previousPenaltyAmount:
      row.previousPenaltyAmount != null ? Number(row.previousPenaltyAmount) : null,
    newPenaltyAmount:
      row.newPenaltyAmount != null ? Number(row.newPenaltyAmount) : null,
    remark: row.remark ?? null,
    performedBy: row.performedBy ? String(row.performedBy) : null,
    performedByName: row.performedBy
      ? actorNameById.get(String(row.performedBy)) ?? null
      : null,
    performedAt: row.performedAt,
  }));
};

export async function listSelfieReminderActionHistory(params: {
  selfieReminderId: string | mongoose.Types.ObjectId;
  companyId?: string | mongoose.Types.ObjectId;
}): Promise<SelfieReminderActionHistoryEntry[]> {
  const match: Record<string, unknown> = {
    selfieReminderId: new mongoose.Types.ObjectId(String(params.selfieReminderId)),
    isDeleted: 0,
  };
  if (params.companyId) {
    match.companyId = new mongoose.Types.ObjectId(String(params.companyId));
  }

  const rows = await SelfieReminderActionHistory.find(match)
    .sort({ performedAt: 1, createdAt: 1 })
    .lean();

  return mapHistoryRows(rows);
}

/** All selfie action history for the same guard + scheduling + shift day. */
export async function listSelfieReminderActionHistoryForShift(params: {
  companyId: string | mongoose.Types.ObjectId;
  guardId: string | mongoose.Types.ObjectId;
  schedulingId: string | mongoose.Types.ObjectId;
  shiftDate: Date;
  excludeReminderId?: string | mongoose.Types.ObjectId | null;
}): Promise<SelfieReminderActionHistoryEntry[]> {
  const match: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(params.companyId)),
    guardId: new mongoose.Types.ObjectId(String(params.guardId)),
    schedulingId: new mongoose.Types.ObjectId(String(params.schedulingId)),
    shiftDate: params.shiftDate,
    isDeleted: 0,
  };
  if (params.excludeReminderId) {
    match.selfieReminderId = {
      $ne: new mongoose.Types.ObjectId(String(params.excludeReminderId)),
    };
  }

  const rows = await SelfieReminderActionHistory.find(match)
    .sort({ performedAt: 1, createdAt: 1 })
    .lean();

  return mapHistoryRows(rows);
}
