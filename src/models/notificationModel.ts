import mongoose, { Schema, Document, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';
import { NotificationType } from '../utils/enum';

export interface INotification {
  userId: String;
  senderId: String;
  title: String;
  description: String,
  notificationType: number;
  isRead: Boolean;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel
    },
    senderId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel
    },
    title: {
      type: String,
    },
    description: {
      type: String
    },
    notificationType: {
      type: Number,
      enum: NotificationType,
    },
    isRead: {
      type: Boolean,
      default: false
    },
  },
  {
    timestamps: true
  }
);


export const Notification = model<INotification>(
  AppStatic.modelConstants.NotificationModel,
  notificationSchema
);
