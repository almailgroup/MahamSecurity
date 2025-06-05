import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface PermissionModelDoc {
  permissionName: string;
  showName: string;
  moduleName: string;
  status: number;
  type: string;
  isDeleted: number;
}

const permissionModelSchema = new Schema<PermissionModelDoc>(
  {
    permissionName: { type: String, trim: true, required: true },
    showName: { type: String, required: true },
    moduleName: { type: String, required: true },
    type: {
      type: String,
      // required: true,
      comment: "1 -> Admin | 2 -> Company",
    },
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
