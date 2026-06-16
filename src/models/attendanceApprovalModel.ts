import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
} from "../utils/enum";

export interface attendanceApprovalModelDoc {
  attendanceId: mongoose.Types.ObjectId;
  guardId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  siteId: mongoose.Types.ObjectId;
  schedulingId: mongoose.Types.ObjectId;
  type: AttendanceApprovalType;
  status: AttendanceApprovalStatus;
  siteStatus?: AttendanceApprovalStatus;
  companyStatus?: AttendanceApprovalStatus;
  scheduledTime: Date;
  actualTime: Date;
  graceMinutes: number;
  minutesDeviation: number;
  siteApprovedBy?: mongoose.Types.ObjectId | null;
  siteApprovedAt?: Date | null;
  companyApprovedBy?: mongoose.Types.ObjectId | null;
  companyApprovedAt?: Date | null;
  rejectedBy?: mongoose.Types.ObjectId | null;
  rejectionReason?: string | null;
  rejectionActionType?: AttendanceRejectionActionType | null;
  penaltyAmount?: number | null;
  shiftRejectionId?: mongoose.Types.ObjectId | null;
  rejectedAt?: Date | null;
  isManualEntry?: boolean;
  isDeleted: number;
}

const attendanceApprovalSchema = new Schema<attendanceApprovalModelDoc>(
  {
    attendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceModel,
      required: true,
    },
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
    type: {
      type: Number,
      enum: AttendanceApprovalType,
      required: true,
    },
    status: {
      type: Number,
      enum: AttendanceApprovalStatus,
      default: AttendanceApprovalStatus.PENDING,
    },
    siteStatus: {
      type: Number,
      enum: AttendanceApprovalStatus,
      default: AttendanceApprovalStatus.PENDING,
    },
    companyStatus: {
      type: Number,
      enum: AttendanceApprovalStatus,
      default: AttendanceApprovalStatus.PENDING,
    },
    scheduledTime: { type: Date, required: true },
    actualTime: { type: Date, required: true },
    graceMinutes: { type: Number, required: true },
    minutesDeviation: { type: Number, required: true },
    siteApprovedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    siteApprovedAt: { type: Date, default: null },
    companyApprovedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    companyApprovedAt: { type: Date, default: null },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    rejectionReason: { type: String, default: null },
    rejectionActionType: {
      type: Number,
      enum: AttendanceRejectionActionType,
      default: null,
    },
    penaltyAmount: { type: Number, default: null },
    shiftRejectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceShiftRejectionModel,
      default: null,
    },
    rejectedAt: { type: Date, default: null },
    isManualEntry: { type: Boolean, default: false },
    isDeleted: { type: Number, default: 0 },
  },
  { timestamps: true }
);

attendanceApprovalSchema.index({ companyId: 1, status: 1, isDeleted: 1 });
attendanceApprovalSchema.index({ siteId: 1, status: 1, isDeleted: 1 });
attendanceApprovalSchema.index({ attendanceId: 1 });
attendanceApprovalSchema.index({ shiftRejectionId: 1 });
attendanceApprovalSchema.index({ companyId: 1, isManualEntry: 1, isDeleted: 1 });

export const AttendanceApproval = model<attendanceApprovalModelDoc>(
  AppStatic.modelConstants.AttendanceApprovalModel,
  attendanceApprovalSchema
);
