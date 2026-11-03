import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { NotificationType, UserType } from "../utils/enum";

export type NotificationLocalizedContent = {
  title?: string;
  description?: string;
};

export interface INotification {
  userId: String;
  senderId: String;
  message?: String;
  /**
   * Full multilingual payload for Send Notification.
   * Shape: { en: { title, description }, ar: {...}, ... }
   * Inbox picks by current UI language; push resolves from this at send time.
   */
  contents?: Record<string, NotificationLocalizedContent>;
  /** All recipients for a single Send Notification document (type SEND_NOTIFICATION). */
  recipientIds?: mongoose.Types.ObjectId[];
  /** company = roles/owner; site = site users; guard = employees. */
  targetType?: "company" | "site_management" | "site_supervisor" | "guard";
  /** When targetType is company, also notify company owners (admin sender). */
  targetOwner?: boolean;
  /** Selected roles or sites at send time (id + display name). */
  selectedTargets?: { id: string; name: string }[];
  /** Users who have read a shared Send Notification. */
  readBy?: mongoose.Types.ObjectId[];
  /** Users who dismissed a shared Send Notification from their inbox. */
  deletedBy?: mongoose.Types.ObjectId[];
  notificationType: number;
  userType: number;
  senderType: number;
  location?: {
    type?: string;
    coordinates: [number, number];
  };
  address?: {
    fullAddress: string;
    country: string;
    state: string;
    city: string;
    street: string;
    zipCode: string;
  };
  taskId?: string | mongoose.ObjectId;
  scheduledTaskId?: string | mongoose.ObjectId;
  leaveId?: string | mongoose.ObjectId;
  schedulingId?: string | mongoose.ObjectId;
  complainId?: string | mongoose.ObjectId;
  ticketId?: string | mongoose.ObjectId;
  attendanceId?: string | mongoose.ObjectId;
  siteManagementId?: string | mongoose.ObjectId;
  siteSupervisorId?: string | mongoose.ObjectId;
  sosId?: string | mongoose.ObjectId;
  profileRequestId?: string | mongoose.ObjectId;
  incidentReportId?: string | mongoose.ObjectId;
  guardId?: string | mongoose.ObjectId;
  manualEntryRequestId?: string | mongoose.ObjectId;
  penaltyId?: string | mongoose.ObjectId;
  selfieReminderId?: string | mongoose.ObjectId;
  peerVerificationId?: string | mongoose.ObjectId;
  announcementId?: string | mongoose.ObjectId;
  policyId?: string | mongoose.ObjectId;
  deliveryId?: string | mongoose.ObjectId;
  documentName?: String;
  taskStatus?: number;
  complainStatus?: number;
  rejectionReason?: String;
  isRead?: Boolean;
}

const selectedTargetSchema = new Schema(
  {
    id: { type: String },
    name: { type: String },
  },
  { _id: false }
);

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
    },
    senderId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
    },
    message: {
      type: String,
    },
    // Plain object { en: { title, description }, ar: {...}, ... } — Mixed avoids Map serialization issues in aggregates/JSON.
    contents: {
      type: Schema.Types.Mixed,
    },
    recipientIds: [
      {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
      },
    ],
    targetType: {
      type: String,
      enum: ["company", "site_management", "site_supervisor", "guard"],
    },
    targetOwner: {
      type: Boolean,
      default: false,
    },
    selectedTargets: {
      type: [selectedTargetSchema],
      default: [],
    },
    readBy: [
      {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
      },
    ],
    deletedBy: [
      {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
      },
    ],
    taskId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.scheduledTaskModel,
    },
    scheduledTaskId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.scheduledTaskModel,
    },
    leaveId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.LeaveModel,
    },
    schedulingId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.SchedulingModel,
    },
    complainId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.ComplainModel,
    },
    ticketId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.ComplainModel,
    },
    attendanceId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.AttendanceModel,
    },
    siteManagementId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
    },
    siteSupervisorId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
    },
    sosId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.SosModel,
    },
    profileRequestId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.ProfileUpdateRequestModel,
    },
    incidentReportId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.IncidentReportModel,
    },
    guardId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel,
    },
    manualEntryRequestId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.ManualEntryRequestModel,
    },
    penaltyId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.PenaltyModel,
    },
    selfieReminderId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.SelfieReminderRequestModel,
    },
    peerVerificationId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.PeerVerificationModel,
    },
    announcementId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.AnnouncementModel,
    },
    policyId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.PolicyModel,
    },
    deliveryId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.DeliveryModel,
    },
    documentName: {
      type: String,
    },
    taskStatus: {
      type: Number,
    },
    complainStatus: {
      type: Number,
    },
    rejectionReason: {
      type: String,
    },
    notificationType: {
      type: Number,
      // Numeric-only values so TS reverse-mapped string keys never confuse mongoose
      enum: Object.values(NotificationType).filter(
        (v): v is number => typeof v === "number"
      ),
    },
    userType: {
      type: Number,
      enum: UserType,
    },
    senderType: {
      type: Number,
      enum: UserType,
    },
    location: {
      type: {
        default: "Point",
        type: String,
      },
      coordinates: {
        default: [0, 0],
        type: [Number],
      },
    },
    address: {
      fullAddress: String,
      country: String,
      state: String,
      city: String,
      street: String,
      zipCode: String,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);
notificationSchema.index({ location: "2dsphere" });
notificationSchema.index({ notificationType: 1, recipientIds: 1 });
notificationSchema.index({ senderId: 1, notificationType: 1, createdAt: -1 });

export const Notification = model<INotification>(
  AppStatic.modelConstants.NotificationModel,
  notificationSchema
);
