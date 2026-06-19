import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface RoleTemplateModelDoc {
  roleCode: string;
  defaultName: string;
  status: number;
  isDeleted: number;
}

const roleTemplateSchema = new Schema<RoleTemplateModelDoc>(
  {
    roleCode: { type: String, trim: true, required: true, unique: true },
    defaultName: { type: String, trim: true, required: true },
    status: {
      type: Number,
      default: 1,
      comment: "1 -> Active | 2 -> In-Active",
    },
    isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
  },
  { timestamps: true }
);

export const RoleTemplate = model<RoleTemplateModelDoc>(
  AppStatic.modelConstants.RoleTemplateModel,
  roleTemplateSchema
);
