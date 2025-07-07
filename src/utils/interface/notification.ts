import mongoose from "mongoose";
import { NotificationType, UserType } from "../enum";

export interface CreateNotificationParams {
    userId: string | mongoose.ObjectId;
    senderId: string | mongoose.ObjectId;
    message: string;
    taskId?: string | mongoose.ObjectId;
    notificationType: NotificationType;
    userType: UserType;
    senderType: UserType;
    taskStatus?: number;
    address?: object;
    location?: object
}

export interface LeaveNotificationOptions {
    guard: any;
    companyId: string | mongoose.Types.ObjectId;
    leave: any;
    totalDays: number;
    reason: string
}

export interface LeaveDecisionNotificationOptions {
    guard: any;
    leave: any;
    decisionBy: any; // user who approved or rejected
    isApproved: boolean;
}

export interface SchedulingNotificationOptions{
    recipientId: string;
    recipientType: number; // UserType.GUARD or UserType.SITES
    senderId: string;
    senderType: number;
    scheduling: any;
}

export interface ComplainNotificationOptions{
    recipientId: string;
    recipientType: number;
    senderId: string;
    senderType: number;
    complainId: string;
}