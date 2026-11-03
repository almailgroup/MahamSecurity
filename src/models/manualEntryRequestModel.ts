import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
  ManualEntryActionType,
  ManualEntryRequestStatus,
  ManualEntrySource,
} from "../utils/enum";

export interface ManualEntryRequestDoc {
  guardId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  siteManagementId: mongoose.Types.ObjectId;
  schedulingId: mongoose.Types.ObjectId;
  date: Date;
  actionType: ManualEntryActionType | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  penaltyAmount?: number | null;
  /** Action applied by company on approve (may differ from site request). */
  appliedActionType?: ManualEntryActionType | null;
  appliedCheckInTime?: string | null;
  appliedCheckOutTime?: string | null;
  appliedPenaltyAmount?: number | null;
  reason?: string | null;
  status: ManualEntryRequestStatus;
  source: ManualEntrySource;
  requestedBy: mongoose.Types.ObjectId;
  requestedByUserType: number;
  appliedBy?: mongoose.Types.ObjectId | null;
  appliedAt?: Date | null;
  rejectedBy?: mongoose.Types.ObjectId | null;
  rejectedAt?: Date | null;
  rejectionReason?: string | null;
  attendanceId?: mongoose.Types.ObjectId | null;
  /** Set when a company revokes an applied penalty: approve vs restore previous day action. */
  revokeAttendanceAction?: "approve" | "keep_previous" | null;
  revokedBy?: mongoose.Types.ObjectId | null;
  revokedAt?: Date | null;
  revokeReason?: string | null;
  isDeleted: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const manualEntryRequestSchema = new Schema<ManualEntryRequestDoc>(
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
    date: { type: Date, required: true },
    actionType: {
      type: Number,
      default: null,
      validate: {
        validator(value: number | null) {
          return (
            value == null ||
            Object.values(ManualEntryActionType).includes(value as ManualEntryActionType)
          );
        },
      },
    },
    checkInTime: { type: String, default: null },
    checkOutTime: { type: String, default: null },
    penaltyAmount: { type: Number, default: null },
    appliedActionType: {
      type: Number,
      enum: ManualEntryActionType,
      default: null,
    },
    appliedCheckInTime: { type: String, default: null },
    appliedCheckOutTime: { type: String, default: null },
    appliedPenaltyAmount: { type: Number, default: null },
    reason: { type: String, default: null },
    status: {
      type: Number,
      enum: [
        ManualEntryRequestStatus.PENDING,
        ManualEntryRequestStatus.APPLIED,
        ManualEntryRequestStatus.REJECTED,
        ManualEntryRequestStatus.CANCELLED,
        ManualEntryRequestStatus.SUPERSEDED,
        ManualEntryRequestStatus.REVOKED,
      ],
      default: ManualEntryRequestStatus.PENDING,
    },
    source: {
      type: Number,
      enum: ManualEntrySource,
      required: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    requestedByUserType: { type: Number, required: true },
    appliedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    appliedAt: { type: Date, default: null },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    rejectedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: null },
    attendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceModel,
      default: null,
    },
    revokeAttendanceAction: {
      type: String,
      enum: ["approve", "keep_previous"],
      default: null,
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    revokedAt: { type: Date, default: null },
    revokeReason: { type: String, default: null },
    isDeleted: { type: Number, default: 0 },
  },
  { timestamps: true }
);

manualEntryRequestSchema.index({ companyId: 1, status: 1, isDeleted: 1 });
manualEntryRequestSchema.index({ siteManagementId: 1, status: 1, isDeleted: 1 });
manualEntryRequestSchema.index({ guardId: 1, date: 1, isDeleted: 1 });

export const ManualEntryRequest = model<ManualEntryRequestDoc>(
  AppStatic.modelConstants.ManualEntryRequestModel,
  manualEntryRequestSchema
);
