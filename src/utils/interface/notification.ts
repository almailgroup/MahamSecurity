import mongoose from "mongoose";
import { NotificationType, UserType } from "../enum";

export interface CreateNotificationParams {
    userId: string | mongoose.ObjectId;
    senderId: string | mongoose.ObjectId;
    message: string;
    /** Multilingual payload: { en: { title, description }, ar: {...}, ... } */
    contents?: Record<string, { title?: string; description?: string }>;
    recipientIds?: (string | mongoose.ObjectId)[];
    taskId?: string | mongoose.ObjectId;
    notificationType: NotificationType;
    userType: UserType;
    senderType: UserType;
    taskStatus?: number;
    address?: object;
    location?: object;
    rejectionReason?: string;
    guardId?: string | mongoose.ObjectId;
    documentName?: string;
}

export interface LeaveNotificationOptions {
    guard: any;
    companyId: string;
    leave: any;
    createdByType?: number;
    senderId: string;
    /** When true, notify company with LEAVE_ESCALATED instead of LEAVE_APPLIED. */
    escalatedToCompany?: boolean;
}
export interface LeaveDecisionNotificationOptions {
    guard: any;
    leave: any;
    decisionBy: any; // user who approved or rejected
    isApproved: boolean;
}

export interface LeaveCancelNotificationOptions {
    guard: any;
    leave: any;
    cancelledBy: any; // company / company-role actor
}

export interface SchedulingNotificationOptions {
    recipientId: string;
    recipientType: number; // UserType.GUARD or UserType.SITE_SUPERVISOR
    senderId: string;
    senderType: number;
    scheduling: any;
}

export interface ComplainNotificationOptions {
    recipientId: string;
    recipientType: number;
    senderId: string;
    senderType: number;
    complainId: string;
}
