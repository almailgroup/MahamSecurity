import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { ComplainHistoryAction } from "../utils/enum";

export interface complainHistoryUserRef {
  user: mongoose.Types.ObjectId | null;
  userType: number | null;
  name: string | null;
}

export interface complainHistoryEntry {
  actionBy: complainHistoryUserRef;
  actionAssign: complainHistoryUserRef;
  assignToRoleId?: mongoose.Types.ObjectId | null;
  assignToSiteManagementId?: mongoose.Types.ObjectId | null;
  assignToSiteSupervisorId?: mongoose.Types.ObjectId | null;
  assignToUserIds?: mongoose.Types.ObjectId[];
  fromStatus: number | null;
  toStatus: number;
  action: ComplainHistoryAction;
  reply: string | null;
  assignmentNotes?: string | null;
  createdAt: Date;
}

export interface complainHistoryModelDoc {
  complainId: mongoose.Types.ObjectId;
  history: complainHistoryEntry[];
}

const userRefSubSchema = new Schema<complainHistoryUserRef>(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    userType: {
      type: Number,
      default: null,
    },
    name: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { _id: false }
);

const complainHistoryEntrySchema = new Schema<complainHistoryEntry>(
  {
    actionBy: {
      type: userRefSubSchema,
      default: () => ({ user: null, userType: null, name: null }),
    },
    actionAssign: {
      type: userRefSubSchema,
      default: () => ({ user: null, userType: null, name: null }),
    },
    assignToRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.RoleModel,
      default: null,
    },
    assignToSiteManagementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    assignToSiteSupervisorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    assignToUserIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: AppStatic.modelConstants.UserModel }],
      default: [],
    },
    fromStatus: { type: Number, default: null },
    toStatus: { type: Number, required: true },
    action: {
      type: String,
      enum: Object.values(ComplainHistoryAction),
      required: true,
      trim: true,
    },
    reply: { type: String, default: null, trim: true },
    assignmentNotes: { type: String, default: null, trim: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

const complainHistoryModelSchema = new Schema<complainHistoryModelDoc>(
  {
    complainId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.ComplainModel,
      required: true,
      unique: true,
      index: true,
    },
    history: {
      type: [complainHistoryEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const ComplainHistory = model<complainHistoryModelDoc>(
  AppStatic.modelConstants.ComplainHistoryModel,
  complainHistoryModelSchema
);
