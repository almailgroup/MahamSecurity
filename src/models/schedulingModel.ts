import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

interface schedulingModelDoc {
  companyId: mongoose.ObjectId;
  shiftId: mongoose.ObjectId;
  /** Assignee user id (Guard or Site Supervisor) */
  assigneeId: mongoose.ObjectId;
  /** UserType.GUARD (default) or UserType.SITE_SUPERVISOR */
  assigneeUserType?: number;
  siteManagementId: mongoose.ObjectId;
  assignedBy: mongoose.ObjectId;
  fromDate: Date;
  toDate: Date;
  isCancel?: number;
  isDeleted?: number;
  instructions: mongoose.ObjectId[];
}

const schedulingModelSchema = new Schema<schedulingModelDoc>(
  {
    companyId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      required: true,
    },
    shiftId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.ShiftingModel,
      required: true,
    },
    assigneeId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    assigneeUserType: {
      type: Number,
      default: UserType.GUARD,
      enum: [UserType.GUARD, UserType.SITE_SUPERVISOR],
      comment: "5 -> Guard | 8 -> Site Supervisor",
    },
    siteManagementId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    assignedBy: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    isCancel: {
      type: Number,
      default: 1,
      comment: "1 -> No | 2 -> Yes",
    },
    isDeleted: {
      type: Number,
      default: 0,
      comment: "0 -> No | 1 -> Yes",
    },
    instructions: [
      {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.InstructionModel,
        default: [],
      },
    ],
  },
  { timestamps: true }
);

schedulingModelSchema.index({ siteManagementId: 1, companyId: 1, isDeleted: 1, isCancel: 1 });
schedulingModelSchema.index({ assigneeId: 1, companyId: 1, isDeleted: 1, isCancel: 1 });
schedulingModelSchema.index({ assigneeUserType: 1, companyId: 1, isDeleted: 1, isCancel: 1 });

export const Scheduling = model<schedulingModelDoc>(
  AppStatic.modelConstants.SchedulingModel,
  schedulingModelSchema
);
