import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
    MessageType,
    SupportTicketAssignType,
    SupportTicketHistoryAction,
    SupportTicketReviewStatus,
    SupportTicketStatus,
    UserType,
} from "../utils/enum";

export interface SupportTicketHistoryUserRef {
    user: mongoose.Types.ObjectId | null;
    userType: number | null;
    name: string | null;
}

export interface SupportTicketHistoryEntry {
    actionBy: SupportTicketHistoryUserRef;
    actionAssign: SupportTicketHistoryUserRef;
    fromStatus: number | null;
    toStatus: number;
    action: SupportTicketHistoryAction;
    notes: string | null;
    createdAt: Date;
}

interface SupportTicketSchemaTypes {
    userId: mongoose.Schema.Types.ObjectId;
    subject?: string | null;
    message?: string | null;
    mediaMessage?: Array<string> | null;
    status?: number;
    ticketNo?: string | null;
    msgType: number;
    userType: number;
    isDeleted: number;
    reviewStatus?: number;
    assignType?: number | null;
    assignToRoleId?: mongoose.Schema.Types.ObjectId | null;
    assignToSiteId?: mongoose.Schema.Types.ObjectId | null;
    assignmentNotes?: string | null;
    firstReminderSentAt?: Date | null;
    finalReminderSentAt?: Date | null;
    isEscalated?: boolean;
    escalatedAt?: Date | null;
    approvedAt?: Date | null;
    approvedBy?: mongoose.Schema.Types.ObjectId | null;
    isResolved?: boolean;
    resolvedAt?: Date | null;
    resolvedBy?: mongoose.Schema.Types.ObjectId | null;
    history?: SupportTicketHistoryEntry[];
    createdAt?: Date;
    updatedAt?: Date;
}

const userRefSubSchema = new Schema<SupportTicketHistoryUserRef>(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        userType: { type: Number, default: null },
        name: { type: String, default: null, trim: true },
    },
    { _id: false }
);

const supportTicketHistoryEntrySchema = new Schema<SupportTicketHistoryEntry>(
    {
        actionBy: {
            type: userRefSubSchema,
            default: () => ({ user: null, userType: null, name: null }),
        },
        actionAssign: {
            type: userRefSubSchema,
            default: () => ({ user: null, userType: null, name: null }),
        },
        fromStatus: { type: Number, default: null },
        toStatus: { type: Number, required: true },
        action: {
            type: String,
            enum: Object.values(SupportTicketHistoryAction),
            required: true,
            trim: true,
        },
        notes: { type: String, default: null, trim: true },
        createdAt: { type: Date, default: () => new Date() },
    },
    { _id: false }
);

const supportTicketSchema = new Schema<SupportTicketSchemaTypes>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        userType: {
            type: Number,
            enum: UserType,
            required: true,
        },
        subject: { type: String },
        message: { type: String },
        mediaMessage: { type: [String] },
        status: { type: Number, default: SupportTicketStatus.OPEN, enum: SupportTicketStatus },
        ticketNo: { type: String },
        msgType: { type: Number, enum: MessageType },
        isDeleted: { type: Number, default: 0 },
        reviewStatus: {
            type: Number,
            default: SupportTicketReviewStatus.NONE,
            enum: SupportTicketReviewStatus,
        },
        assignType: {
            type: Number,
            enum: SupportTicketAssignType,
            default: null,
        },
        assignToRoleId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.RoleModel,
            default: null,
        },
        assignToSiteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        assignmentNotes: { type: String, default: null },
        firstReminderSentAt: { type: Date, default: null },
        finalReminderSentAt: { type: Date, default: null },
        isEscalated: { type: Boolean, default: false },
        escalatedAt: { type: Date, default: null },
        approvedAt: { type: Date, default: null },
        approvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        isResolved: { type: Boolean, default: false },
        resolvedAt: { type: Date, default: null },
        resolvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        history: {
            type: [supportTicketHistoryEntrySchema],
            default: [],
        },
    },
    { timestamps: true }
);

supportTicketSchema.index({ userType: 1 });
supportTicketSchema.index({ reviewStatus: 1 });

export const SupportTicket = model<SupportTicketSchemaTypes>(
    AppStatic.modelConstants.SupportTicketModel,
    supportTicketSchema
);
