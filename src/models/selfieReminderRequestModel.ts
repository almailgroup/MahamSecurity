import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
  SelfieReminderActionStatus,
  SelfieReminderSource,
  SelfieReminderStatus,
} from "../utils/enum";

export interface ISelfieReminderRequest {
  dailyAttendanceId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  siteId: mongoose.Types.ObjectId;
  guardId: mongoose.Types.ObjectId;
  schedulingId?: mongoose.Types.ObjectId | null;
  shiftId?: mongoose.Types.ObjectId | null;
  attendanceId?: mongoose.Types.ObjectId | null;
  scheduledAt: Date;
  sentAt?: Date | null;
  deadlineAt?: Date | null;
  notificationId?: mongoose.Types.ObjectId | null;
  source: SelfieReminderSource;
  status: SelfieReminderStatus;
  selfieImageUrl?: string | null;
  selfieLatitude?: number | null;
  selfieLongitude?: number | null;
  selfieUploadedAt?: Date | null;
  withinGeofence?: boolean | null;
  actionStatus?: SelfieReminderActionStatus | null;
  actionTimeoutMinutes?: number | null;
  isDeleted: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const selfieReminderRequestSchema = new Schema<ISelfieReminderRequest>(
  {
    dailyAttendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.DailyAttendance,
      required: true,
      index: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.CompanyModel,
      required: true,
      index: true,
    },
    siteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      required: true,
      index: true,
    },
    schedulingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.SchedulingModel,
      default: null,
    },
    shiftId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.ShiftingModel,
      default: null,
    },
    attendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceModel,
      default: null,
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    deadlineAt: {
      type: Date,
      default: null,
      index: true,
    },
    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.NotificationModel,
      default: null,
    },
    source: {
      type: Number,
      enum: SelfieReminderSource,
      default: SelfieReminderSource.SCHEDULED,
    },
    status: {
      type: Number,
      enum: SelfieReminderStatus,
      default: SelfieReminderStatus.PENDING,
      index: true,
    },
    selfieImageUrl: {
      type: String,
      default: null,
    },
    selfieLatitude: {
      type: Number,
      default: null,
    },
    selfieLongitude: {
      type: Number,
      default: null,
    },
    selfieUploadedAt: {
      type: Date,
      default: null,
    },
    withinGeofence: {
      type: Boolean,
      default: null,
    },
    actionStatus: {
      type: Number,
      enum: SelfieReminderActionStatus,
      default: null,
    },
    actionTimeoutMinutes: {
      type: Number,
      default: null,
    },
    isDeleted: {
      type: Number,
      default: 0,
      comment: "0 -> No | 1 -> Yes",
    },
  },
  { timestamps: true }
);

selfieReminderRequestSchema.index({
  dailyAttendanceId: 1,
  source: 1,
  status: 1,
  isDeleted: 1,
});
selfieReminderRequestSchema.index({
  status: 1,
  scheduledAt: 1,
  isDeleted: 1,
});
selfieReminderRequestSchema.index({
  status: 1,
  deadlineAt: 1,
  isDeleted: 1,
});
selfieReminderRequestSchema.index({
  companyId: 1,
  status: 1,
  actionStatus: 1,
  isDeleted: 1,
});

export const SelfieReminderRequest = model<ISelfieReminderRequest>(
  AppStatic.modelConstants.SelfieReminderRequestModel,
  selfieReminderRequestSchema
);
