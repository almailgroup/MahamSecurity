import mongoose, { Schema, Document } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { AssetCondition, AssetStatus } from "../utils/enum";

export interface IAssetPhoto {
  name: string;
  fileUrl: string;
  fileType?: string | null;
  fileSize?: number | null;
  thumbnail?: string | null;
}

export interface IAsset extends Document {
  companyId: mongoose.Types.ObjectId;
  name: string;
  assetTag: string;
  serialNumber?: string | null;
  category: mongoose.Types.ObjectId;
  condition: AssetCondition;
  description?: string | null;
  photos: IAssetPhoto[];
  status: AssetStatus;
  currentSupervisorId?: mongoose.Types.ObjectId | null;
  currentGuardId?: mongoose.Types.ObjectId | null;
  currentSiteId?: mongoose.Types.ObjectId | null;
  isActive: number;
  isDeleted: number;
  addedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const assetPhotoSchema = new Schema<IAssetPhoto>(
  {
    name: { type: String, required: true, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    fileType: { type: String, default: null, trim: true },
    fileSize: { type: Number, default: null },
    thumbnail: { type: String, default: null, trim: true },
  },
  { _id: false }
);

const assetSchema = new Schema<IAsset>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    assetTag: { type: String, required: true, trim: true },
    serialNumber: { type: String, default: null, trim: true },
    category: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AssetCategoryModel,
      required: true,
      index: true,
    },
    condition: {
      type: Number,
      enum: Object.values(AssetCondition).filter((v) => typeof v === "number"),
      default: AssetCondition.GOOD,
    },
    description: { type: String, default: null, trim: true },
    photos: { type: [assetPhotoSchema], default: [] },
    status: {
      type: Number,
      enum: Object.values(AssetStatus).filter((v) => typeof v === "number"),
      default: AssetStatus.AVAILABLE,
      index: true,
    },
    currentSupervisorId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    currentGuardId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    currentSiteId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> Inactive" },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    addedBy: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
  },
  { timestamps: true }
);

assetSchema.index(
  { companyId: 1, assetTag: 1 },
  { unique: true, partialFilterExpression: { isDeleted: 0 } }
);
assetSchema.index(
  { companyId: 1, serialNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isDeleted: 0,
      serialNumber: { $type: "string", $gt: "" },
    },
  }
);
assetSchema.index({ companyId: 1, currentSiteId: 1, status: 1 });
assetSchema.index({ companyId: 1, currentGuardId: 1 });
assetSchema.index({ companyId: 1, currentSupervisorId: 1 });

export const Asset = mongoose.model<IAsset>(
  AppStatic.modelConstants.AssetModel,
  assetSchema
);
