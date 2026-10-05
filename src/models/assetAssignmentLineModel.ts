import mongoose, { Schema, Document } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { AssetAssignmentLineStatus, AssetCondition, AssetStatus } from "../utils/enum";

export interface IAssetAssignmentLine extends Document {
  batchId: mongoose.Types.ObjectId;
  assetId: mongoose.Types.ObjectId;
  status: AssetAssignmentLineStatus;
  conditionAtAssign?: AssetCondition | null;
  conditionAtReturn?: AssetCondition | null;
  damageNotes?: string | null;
  lostNotes?: string | null;
  previousStatus?: AssetStatus | null;
  previousSupervisorId?: mongoose.Types.ObjectId | null;
  previousGuardId?: mongoose.Types.ObjectId | null;
  previousSiteId?: mongoose.Types.ObjectId | null;
  handoverAt?: Date | null;
  returnedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const assetAssignmentLineSchema = new Schema<IAssetAssignmentLine>(
  {
    batchId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AssetAssignmentBatchModel,
      required: true,
      index: true,
    },
    assetId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AssetModel,
      required: true,
      index: true,
    },
    status: {
      type: Number,
      enum: Object.values(AssetAssignmentLineStatus).filter((v) => typeof v === "number"),
      default: AssetAssignmentLineStatus.PENDING_HANDOVER,
    },
    conditionAtAssign: {
      type: Number,
      enum: Object.values(AssetCondition).filter((v) => typeof v === "number"),
      default: null,
    },
    conditionAtReturn: {
      type: Number,
      enum: Object.values(AssetCondition).filter((v) => typeof v === "number"),
      default: null,
    },
    damageNotes: { type: String, default: null, trim: true },
    lostNotes: { type: String, default: null, trim: true },
    previousStatus: {
      type: Number,
      enum: Object.values(AssetStatus).filter((v) => typeof v === "number"),
      default: null,
    },
    previousSupervisorId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    previousGuardId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    previousSiteId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    handoverAt: { type: Date, default: null },
    returnedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

assetAssignmentLineSchema.index({ assetId: 1, status: 1 });

export const AssetAssignmentLine = mongoose.model<IAssetAssignmentLine>(
  AppStatic.modelConstants.AssetAssignmentLineModel,
  assetAssignmentLineSchema
);
