import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { NotificationType, UserType } from "../utils/enum";
export interface INotification {
  userId: String;
  senderId: String;
  // title: String;
  message?: String;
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
  siteId?: string | mongoose.ObjectId;
  sosId?: string | mongoose.ObjectId;
  profileRequestId?: string | mongoose.ObjectId;
  incidentReportId?: string | mongoose.ObjectId;
  guardId?: string | mongoose.ObjectId;
  manualEntryRequestId?: string | mongoose.ObjectId;
  penaltyId?: string | mongoose.ObjectId;
  selfieReminderId?: string | mongoose.ObjectId;
  announcementId?: string | mongoose.ObjectId;
  taskStatus?: number;
  complainStatus?: number;
  rejectionReason?: String;
  isRead?: Boolean;
}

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
    // title: {
    //   type: String
    // },
    message: {
      type: String,
    },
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
    siteId: {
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
    announcementId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.AnnouncementModel,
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
      enum: NotificationType,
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

export const Notification = model<INotification>(
  AppStatic.modelConstants.NotificationModel,
  notificationSchema
);
