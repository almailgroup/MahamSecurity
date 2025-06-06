import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface PermissionModelDoc {
  userId: mongoose.ObjectId;
  permissionName: string;
  showName: string;
  moduleName: string;
  status: number;
  isDeleted: number;
}

const permissionModelSchema = new Schema<PermissionModelDoc>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    permissionName: { type: String, trim: true, required: true },
    showName: { type: String, required: true },
    moduleName: { type: String, required: true },
    status: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
  },
  { timestamps: true }
);

export const Permission = model<PermissionModelDoc>(
  AppStatic.modelConstants.PermissionModel,
  permissionModelSchema
);
