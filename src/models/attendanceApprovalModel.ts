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
  siteManagementId: mongoose.Types.ObjectId;
  schedulingId: mongoose.Types.ObjectId;
  type: AttendanceApprovalType;
  siteStatus?: AttendanceApprovalStatus;
  companyStatus?: AttendanceApprovalStatus;
  escalatedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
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
  penaltyOptionId?: mongoose.Types.ObjectId | null;
  rejectedAt?: Date | null;
  /** True after company revokes a day-final rejection (penalty / half-day / absent). */
  penaltyRevoked?: boolean;
  penaltyRevokedBy?: mongoose.Types.ObjectId | null;
  penaltyRevokedAt?: Date | null;
  penaltyRevokeReason?: string | null;
  /** Chosen when revoking the active day-final approval. */
  revokeAttendanceAction?: "approve" | "keep_previous" | null;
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
    siteManagementId: {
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
    escalatedAt: { type: Date, default: null },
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
    penaltyOptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.PenaltyOptionModel,
      default: null,
    },
    rejectedAt: { type: Date, default: null },
    penaltyRevoked: { type: Boolean, default: false },
    penaltyRevokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    penaltyRevokedAt: { type: Date, default: null },
    penaltyRevokeReason: { type: String, default: null },
    revokeAttendanceAction: {
      type: String,
      enum: ["approve", "keep_previous"],
      default: null,
    },
    isDeleted: { type: Number, default: 0 },
  },
  { timestamps: true }
);

attendanceApprovalSchema.index({ companyId: 1, companyStatus: 1, isDeleted: 1 });
attendanceApprovalSchema.index({ siteManagementId: 1, siteStatus: 1, isDeleted: 1 });
attendanceApprovalSchema.index({ siteStatus: 1, companyStatus: 1, isDeleted: 1 });
attendanceApprovalSchema.index({ attendanceId: 1 });

export const AttendanceApproval = model<attendanceApprovalModelDoc>(
  AppStatic.modelConstants.AttendanceApprovalModel,
  attendanceApprovalSchema
);