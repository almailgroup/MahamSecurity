import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface AssetCategoryModelDoc {
  companyId: mongoose.Types.ObjectId;
  title: string;
  isActive: number;
  isDeleted: number;
}

const assetCategorySchema = new Schema<AssetCategoryModelDoc>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> Inactive" },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
  },
  { timestamps: true }
);

assetCategorySchema.index(
  { companyId: 1, title: 1 },
  { unique: true, partialFilterExpression: { isDeleted: 0 } }
);

export const AssetCategory = model<AssetCategoryModelDoc>(
  AppStatic.modelConstants.AssetCategoryModel,
  assetCategorySchema
);
