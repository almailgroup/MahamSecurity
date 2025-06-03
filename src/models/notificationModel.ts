import mongoose, { Schema, Document, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';
import { NotificationType } from '../utils/enum';

export interface INotification {
  userId: String;
  senderId: String;
  description: String,
  notificationType: number;
  location: {
    type: string;
    coordinates: [number, number];
  };
  address: {
    fullAddress: string;
    country: string;
    state: string;
    city: string;
    street: string;
    zipCode: string;
  };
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
    description: {
      type: String
    },
    notificationType: {
      type: Number,
      enum: NotificationType,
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
      default: false
    },
  },
  {
    timestamps: true
  }
);
notificationSchema.index({ location: "2dsphere" });

export const Notification = model<INotification>(
  AppStatic.modelConstants.NotificationModel,
  notificationSchema
);
