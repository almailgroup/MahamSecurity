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
  fromStatus?: number | null;
  toStatus: number;
  action: ComplainHistoryAction;
}) => {
  const complainObjectId = new mongoose.Types.ObjectId(String(params.complainId));

  const [actionBy, actionAssign] = await Promise.all([
    resolveUserRef(params.actionBy),
    resolveUserRef(params.actionAssign),
  ]);

  const entry = {
    actionBy,
    actionAssign,
    fromStatus: params.fromStatus ?? null,
    toStatus: params.toStatus,
    action: params.action,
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
