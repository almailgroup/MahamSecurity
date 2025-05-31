import mongoose, { Schema, Document, model } from 'mongoose';
import AppStatic from '../utils/common/AppStatic';
import { UserType } from '../utils/enum';

export interface INotification {
  userId: String;
  senderId: String;
  userType:number,
  title: String;
  senderType:number,
  description:String,
  notificationType: 'alert' | 'warning' | 'info' | 'success';
  isRead:Boolean;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type:mongoose.Types.ObjectId,
    },
    senderId: {
      type: mongoose.Types.ObjectId,
      ref: AppStatic.modelConstants.UserModel
    },
    userType: {
      type: Number,
      enum: UserType
    },
    title: {
      type: String,
    },
    senderType: {
      type: Number,
      enum: UserType
    },
    description:{
        type:String
    },
    notificationType: {
      type: String,
      enum: ['alert', 'warning', 'info', 'success'],
      default: 'info'
    },
    isRead:{
        type:Boolean,
        default:false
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
