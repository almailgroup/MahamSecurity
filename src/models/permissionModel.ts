import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface PermissionModelDoc {
  permissionName: string;
  showName: string;
  moduleName: string;
  status: number;
  type: string;
}

const permissionModelSchema = new Schema<PermissionModelDoc>(
  {
    permissionName: { type: String, trim: true, required: true },
    showName: { type: String, required: true },
    moduleName: { type: String, required: true },
    type: { type: String, required: true },
    status: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
  },
  { timestamps: true }
);

export const Permission = model<PermissionModelDoc>(
  AppStatic.modelConstants.PermissionModel,
  permissionModelSchema
);
