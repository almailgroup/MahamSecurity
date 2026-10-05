import mongoose, { Schema, Document } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { AssetAssignmentAction, AssetStatus } from "../utils/enum";

export interface IAssetAssignmentHistory extends Document {
  assetId: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId | null;
  lineId?: mongoose.Types.ObjectId | null;
  action: AssetAssignmentAction;
  fromSupervisorId?: mongoose.Types.ObjectId | null;
  fromGuardId?: mongoose.Types.ObjectId | null;
  fromSiteId?: mongoose.Types.ObjectId | null;
  toSupervisorId?: mongoose.Types.ObjectId | null;
  toGuardId?: mongoose.Types.ObjectId | null;
  toSiteId?: mongoose.Types.ObjectId | null;
  fromStatus?: AssetStatus | null;
  toStatus?: AssetStatus | null;
  actorId: mongoose.Types.ObjectId;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const assetAssignmentHistorySchema = new Schema<IAssetAssignmentHistory>(
  {
    assetId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AssetModel,
      required: true,
      index: true,
    },
    batchId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AssetAssignmentBatchModel,
      default: null,
    },
    lineId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AssetAssignmentLineModel,
      default: null,
    },
    action: {
      type: String,
      enum: Object.values(AssetAssignmentAction),
      required: true,
    },
    fromSupervisorId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    fromGuardId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    fromSiteId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    toSupervisorId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    toGuardId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    toSiteId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    fromStatus: {
      type: Number,
      enum: Object.values(AssetStatus).filter((v) => typeof v === "number"),
      default: null,
    },
    toStatus: {
      type: Number,
      enum: Object.values(AssetStatus).filter((v) => typeof v === "number"),
      default: null,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    notes: { type: String, default: null, trim: true },
  },
  { timestamps: true }
);

assetAssignmentHistorySchema.index({ assetId: 1, createdAt: -1 });

export const AssetAssignmentHistory = mongoose.model<IAssetAssignmentHistory>(
  AppStatic.modelConstants.AssetAssignmentHistoryModel,
  assetAssignmentHistorySchema
);
