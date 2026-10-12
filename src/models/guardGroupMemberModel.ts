import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface IGuardGroupMember extends Document {
  companyId: mongoose.Types.ObjectId;
  guardGroupId: mongoose.Types.ObjectId;
  guardIds: mongoose.Types.ObjectId[];
  isDeleted: boolean;
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const guardGroupMemberSchema = new Schema<IGuardGroupMember>(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    guardGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.GuardGroupModel,
      required: true,
      index: true,
    },
    guardIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
      },
    ],
    isDeleted: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// One active member document per group in the company
guardGroupMemberSchema.index(
  { companyId: 1, guardGroupId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

// Ensure 1 guard can only be assigned to 1 group per company at a time
guardGroupMemberSchema.index(
  { companyId: 1, guardIds: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

export const GuardGroupMember = model<IGuardGroupMember>(
  AppStatic.modelConstants.GuardGroupMemberModel,
  guardGroupMemberSchema
);
