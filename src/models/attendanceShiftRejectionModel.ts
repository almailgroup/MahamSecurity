import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { AttendanceRejectionActionType } from "../utils/enum";

export interface AttendanceShiftRejectionDoc {
  guardId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  siteId: mongoose.Types.ObjectId;
  schedulingId: mongoose.Types.ObjectId;
  shiftDate: Date;
  rejectionActionType: AttendanceRejectionActionType;
  penaltyAmount?: number | null;
  rejectionReason?: string | null;
  rejectedBy: mongoose.Types.ObjectId;
  rejectedAt: Date;
  lastUpdatedBy?: mongoose.Types.ObjectId | null;
  lastUpdatedAt?: Date | null;
  isDeleted: number;
}

const attendanceShiftRejectionSchema = new Schema<AttendanceShiftRejectionDoc>(
  {
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    siteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    schedulingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SchedulingModel,
      required: true,
    },
    shiftDate: { type: Date, required: true },
    rejectionActionType: {
      type: Number,
      enum: AttendanceRejectionActionType,
      required: true,
    },
    rejectionReason: { type: String, default: null },
    penaltyAmount: { type: Number, default: 0 },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    rejectedAt: { type: Date, required: true },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    lastUpdatedAt: { type: Date, default: null },
    isDeleted: { type: Number, default: 0 },
  },
  { timestamps: true }
);

attendanceShiftRejectionSchema.index(
  { guardId: 1, schedulingId: 1, shiftDate: 1, isDeleted: 1 },
  { unique: true, name: "unique_guard_scheduling_shift_date_rejection" }
);

export const AttendanceShiftRejection = model<AttendanceShiftRejectionDoc>(
  AppStatic.modelConstants.AttendanceShiftRejectionModel,
  attendanceShiftRejectionSchema
);
