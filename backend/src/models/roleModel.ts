import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface RoleModelDoc {
  roleName: string;
  userId: mongoose.ObjectId;
  permissionIds: mongoose.Types.ObjectId[];
  status: number;
  isDeleted: number;
  roleCode?: string | null;
}

const roleModelSchema = new Schema<RoleModelDoc>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    roleName: { type: String, trim: true, required: true },
    roleCode: { type: String, trim: true, default: null },
    permissionIds: {
      type: [mongoose.Types.ObjectId],
      ref: AppStatic.modelConstants.PermissionModel,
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

export const Role = model<RoleModelDoc>(AppStatic.modelConstants.RoleModel, roleModelSchema);
