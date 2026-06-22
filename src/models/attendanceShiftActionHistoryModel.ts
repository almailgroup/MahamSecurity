import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
  AttendanceApprovalStatus,
  AttendanceRejectionActionType,
  AttendanceShiftHistoryEventType,
} from "../utils/enum";

export interface AttendanceShiftActionHistoryDoc {
  companyId: mongoose.Types.ObjectId;
  guardId: mongoose.Types.ObjectId;
  siteId: mongoose.Types.ObjectId;
  schedulingId: mongoose.Types.ObjectId;
  shiftDate: Date;
  approvalRequestId?: mongoose.Types.ObjectId | null;
  shiftRejectionId?: mongoose.Types.ObjectId | null;
  eventType: AttendanceShiftHistoryEventType;
  previousStatus?: AttendanceApprovalStatus | null;
  newStatus?: AttendanceApprovalStatus | null;
  previousRejectionActionType?: AttendanceRejectionActionType | null;
  newRejectionActionType?: AttendanceRejectionActionType | null;
  previousPenaltyAmount?: number | null;
  newPenaltyAmount?: number | null;
  remark?: string | null;
  performedBy: mongoose.Types.ObjectId;
  performedAt: Date;
  isDeleted: number;
}

const attendanceShiftActionHistorySchema = new Schema<AttendanceShiftActionHistoryDoc>(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    guardId: {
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
    approvalRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceApprovalModel,
      default: null,
    },
    shiftRejectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceShiftRejectionModel,
      default: null,
    },
    eventType: {
      type: Number,
      enum: AttendanceShiftHistoryEventType,
      required: true,
    },
    previousStatus: {
      type: Number,
      enum: AttendanceApprovalStatus,
      default: null,
    },
    newStatus: {
      type: Number,
      enum: AttendanceApprovalStatus,
      default: null,
    },
    previousRejectionActionType: {
      type: Number,
      enum: AttendanceRejectionActionType,
      default: null,
    },
    newRejectionActionType: {
      type: Number,
      enum: AttendanceRejectionActionType,
      default: null,
    },
    previousPenaltyAmount: { type: Number, default: null },
    newPenaltyAmount: { type: Number, default: null },
    remark: { type: String, default: null },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
    },
    performedAt: { type: Date, required: true },
    isDeleted: { type: Number, default: 0 },
  },
  { timestamps: true }
);

attendanceShiftActionHistorySchema.index({ guardId: 1, schedulingId: 1, shiftDate: 1, isDeleted: 1 });
attendanceShiftActionHistorySchema.index({ approvalRequestId: 1, isDeleted: 1 });
attendanceShiftActionHistorySchema.index({ shiftRejectionId: 1, isDeleted: 1 });
attendanceShiftActionHistorySchema.index({ companyId: 1, shiftDate: -1 });

export const AttendanceShiftActionHistory = model<AttendanceShiftActionHistoryDoc>(
  AppStatic.modelConstants.AttendanceShiftActionHistoryModel,
  attendanceShiftActionHistorySchema
);
