import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { RolePermissionType } from "../utils/enum";

interface PermissionModelDoc {
  permissionName: string;
  // showName: string;
  en: { showName: string; moduleName: string };
  ar: { showName: string; moduleName: string };
  hi: { showName: string; moduleName: string };
  ur: { showName: string; moduleName: string };
  // moduleName: string;
  status: number;
  type: number;
  isDeleted: number;
}

const permissionModelSchema = new Schema<PermissionModelDoc>(
  {
    permissionName: { type: String, trim: true, required: true },
    // showName: { type: String, required: true },
    en: {
      showName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
      moduleName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
    },
    ar: {
      showName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
      moduleName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
    },
    hi: {
      showName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
      moduleName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
    },
    ur: {
      showName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
      moduleName: {
        type: mongoose.Schema.Types.String,
        require: true,
      },
    },
    // moduleName: { type: String, required: true },
    type: {
      type: Number,
      // required: true,
      enum: RolePermissionType,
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
