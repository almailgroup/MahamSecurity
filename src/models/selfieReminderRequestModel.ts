import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
  AttendanceApprovalStatus,
  SelfieReminderActionStatus,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
  SelfieReminderSource,
  SelfieReminderStatus,
  SelfieReminderTargetType,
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
  warningAt?: Date | null;
  graceDeadlineAt?: Date | null;
  /** When site review was escalated to company (timeout or no SS). */
  escalatedAt?: Date | null;
  /** Deadline for site supervisor to approve/reject before auto-escalate. */
  supervisorReviewDeadlineAt?: Date | null;
  reasonSubmittedAt?: Date | null;
  reviewedAt?: Date | null;
  reviewedBy?: mongoose.Types.ObjectId | null;
  requestedBy?: mongoose.Types.ObjectId | null;
  /** UserType of sender at send time (null = scheduled / system). */
  requestedByUserType?: number | null;
  siteStatus?: AttendanceApprovalStatus | null;
  companyStatus?: AttendanceApprovalStatus | null;
  siteReviewedBy?: mongoose.Types.ObjectId | null;
  siteReviewedAt?: Date | null;
  companyReviewedBy?: mongoose.Types.ObjectId | null;
  companyReviewedAt?: Date | null;
  siteReviewDecision?: SelfieReminderReviewDecision | null;
  siteReviewAction?: SelfieReminderReviewAction | null;
  siteReviewNotes?: string | null;
  targetType?: SelfieReminderTargetType | null;
  targetId?: mongoose.Types.ObjectId | null;
  targetIds?: mongoose.Types.ObjectId[] | null;
  guardReason?: string | null;
  reviewDecision?: SelfieReminderReviewDecision | null;
  reviewAction?: SelfieReminderReviewAction | null;
  reviewNotes?: string | null;
  penaltyId?: mongoose.Types.ObjectId | null;
  /** True after company revokes a day-final selfie rejection. */
  dayFinalRevoked?: boolean;
  dayFinalRevokedBy?: mongoose.Types.ObjectId | null;
  dayFinalRevokedAt?: Date | null;
  dayFinalRevokeReason?: string | null;
  revokeAttendanceAction?: "approve" | "keep_previous" | null;
  notificationId?: mongoose.Types.ObjectId | null;
  warningNotificationId?: mongoose.Types.ObjectId | null;
  source: SelfieReminderSource;
  status: SelfieReminderStatus;
  selfieImageUrl?: string | null;
  selfieLatitude?: number | null;
  selfieLongitude?: number | null;
  selfieUploadedAt?: Date | null;
  withinGeofence?: boolean | null;
  actionStatus?: SelfieReminderActionStatus | null;
  actionTimeoutMinutes?: number | null;
  /** Snapshot of minutes allowed to upload after the warning notification. */
  warningGraceMinutes?: number | null;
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
    warningAt: {
      type: Date,
      default: null,
    },
    graceDeadlineAt: {
      type: Date,
      default: null,
      index: true,
    },
    escalatedAt: {
      type: Date,
      default: null,
      index: true,
    },
    supervisorReviewDeadlineAt: {
      type: Date,
      default: null,
      index: true,
    },
    reasonSubmittedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    requestedByUserType: {
      type: Number,
      default: null,
      index: true,
    },
    siteStatus: {
      type: Number,
      enum: AttendanceApprovalStatus,
      default: AttendanceApprovalStatus.PENDING,
      index: true,
    },
    companyStatus: {
      type: Number,
      enum: AttendanceApprovalStatus,
      default: AttendanceApprovalStatus.PENDING,
      index: true,
    },
    siteReviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    siteReviewedAt: {
      type: Date,
      default: null,
    },
    companyReviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    companyReviewedAt: {
      type: Date,
      default: null,
    },
    siteReviewDecision: {
      type: Number,
      enum: SelfieReminderReviewDecision,
      default: null,
    },
    siteReviewAction: {
      type: Number,
      enum: SelfieReminderReviewAction,
      default: null,
    },
    siteReviewNotes: {
      type: String,
      default: null,
      maxlength: 2000,
    },
    targetType: {
      type: Number,
      enum: SelfieReminderTargetType,
      default: null,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    targetIds: {
      type: [mongoose.Schema.Types.ObjectId],
      default: null,
    },
    guardReason: {
      type: String,
      default: null,
      maxlength: 2000,
    },
    reviewDecision: {
      type: Number,
      enum: SelfieReminderReviewDecision,
      default: null,
    },
    reviewAction: {
      type: Number,
      enum: SelfieReminderReviewAction,
      default: null,
    },
    reviewNotes: {
      type: String,
      default: null,
      maxlength: 2000,
    },
    penaltyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.PenaltyModel,
      default: null,
    },
    dayFinalRevoked: { type: Boolean, default: false },
    dayFinalRevokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
      default: null,
    },
    dayFinalRevokedAt: { type: Date, default: null },
    dayFinalRevokeReason: { type: String, default: null, maxlength: 2000 },
    revokeAttendanceAction: {
      type: String,
      enum: ["approve", "keep_previous"],
      default: null,
    },
    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: AppStatic.modelConstants.NotificationModel,
      default: null,
    },
    warningNotificationId: {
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
    warningGraceMinutes: {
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
  status: 1,
  graceDeadlineAt: 1,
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
