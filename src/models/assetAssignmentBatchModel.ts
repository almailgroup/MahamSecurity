import mongoose, { Schema, Document } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { AssetAssignmentBatchStatus, AssetAssignmentLevel } from "../utils/enum";

export interface IAssetAssignmentBatch extends Document {
  companyId: mongoose.Types.ObjectId;
  level: AssetAssignmentLevel;
  fromUserId?: mongoose.Types.ObjectId | null;
  toUserId: mongoose.Types.ObjectId;
  toSiteId?: mongoose.Types.ObjectId | null;
  status: AssetAssignmentBatchStatus;
  notes?: string | null;
  createdBy: mongoose.Types.ObjectId;
  isDeleted: number;
  createdAt: Date;
  updatedAt: Date;
}

const assetAssignmentBatchSchema = new Schema<IAssetAssignmentBatch>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    level: {
      type: Number,
      enum: Object.values(AssetAssignmentLevel).filter((v) => typeof v === "number"),
      required: true,
    },
    fromUserId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    toUserId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    toSiteId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    status: {
      type: Number,
      enum: Object.values(AssetAssignmentBatchStatus).filter((v) => typeof v === "number"),
      default: AssetAssignmentBatchStatus.PENDING_HANDOVER,
    },
    notes: { type: String, default: null, trim: true },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
  },
  { timestamps: true }
);

assetAssignmentBatchSchema.index({ companyId: 1, status: 1, createdAt: -1 });

export const AssetAssignmentBatch = mongoose.model<IAssetAssignmentBatch>(
  AppStatic.modelConstants.AssetAssignmentBatchModel,
  assetAssignmentBatchSchema
);
