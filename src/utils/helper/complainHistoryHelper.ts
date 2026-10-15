import mongoose from "mongoose";
import { ComplainHistory } from "../../models/complainHistoryModel";
import { User } from "../../models/userModel";
import { ComplainHistoryAction } from "../enum";

export type ComplainAuditUserRef = {
  user: mongoose.Types.ObjectId | string | null;
  userType: number | null;
};

const resolveUserRef = async (ref?: ComplainAuditUserRef | null) => {
  if (!ref?.user) {
    return { user: null, userType: null, name: null };
  }
  const userId = new mongoose.Types.ObjectId(String(ref.user));
  const u = await User.findById(userId).select("name").lean();
  return {
    user: userId,
    userType: ref.userType ?? null,
    name: u?.name ?? null,
  };
};

export const addComplainAuditLog = async (params: {
  complainId: mongoose.Types.ObjectId | string;
  actionBy?: ComplainAuditUserRef;
  actionAssign?: ComplainAuditUserRef;
  assignToRoleId?: mongoose.Types.ObjectId | string | null;
  assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
  assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
  assignToUserIds?: mongoose.Types.ObjectId[] | string[];
  fromStatus?: number | null;
  toStatus: number;
  action: ComplainHistoryAction;
  reply?: string | null;
  assignmentNotes?: string | null;
}) => {
  const complainObjectId = new mongoose.Types.ObjectId(String(params.complainId));

  const [actionBy, actionAssign] = await Promise.all([
    resolveUserRef(params.actionBy),
    resolveUserRef(params.actionAssign),
  ]);

  const trimmedReply =
    typeof params.reply === "string" && params.reply.trim().length > 0
      ? params.reply.trim()
      : null;

  const entry = {
    actionBy,
    actionAssign,
    assignToRoleId: params.assignToRoleId
      ? new mongoose.Types.ObjectId(String(params.assignToRoleId))
      : null,
    assignToSiteManagementId: params.assignToSiteManagementId
      ? new mongoose.Types.ObjectId(String(params.assignToSiteManagementId))
      : null,
    assignToSiteSupervisorId: params.assignToSiteSupervisorId
      ? new mongoose.Types.ObjectId(String(params.assignToSiteSupervisorId))
      : null,
    assignToUserIds: (params.assignToUserIds ?? []).map(
      (id) => new mongoose.Types.ObjectId(String(id))
    ),
    fromStatus: params.fromStatus ?? null,
    toStatus: params.toStatus,
    action: params.action,
    reply: trimmedReply,
    assignmentNotes: params.assignmentNotes ?? null,
    createdAt: new Date(),
  };

  await ComplainHistory.findOneAndUpdate(
    { complainId: complainObjectId },
    {
      $setOnInsert: { complainId: complainObjectId },
      $push: { history: entry },
    },
    { upsert: true, new: true }
  );
};
