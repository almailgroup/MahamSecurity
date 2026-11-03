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

export interface SupportTicketHistoryEntry {
    actionBy: mongoose.Types.ObjectId | null;
    actionAssign: mongoose.Types.ObjectId | null;
    actionAssignUser: mongoose.Types.ObjectId | null;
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
    /** Assigned Site Management user (on approve/reassign to Site Manager). */
    assignToSiteManagementId?: mongoose.Schema.Types.ObjectId | null;
    /** Assigned Site Supervisor user (on approve/reassign to Site Supervisor). */
    assignToSiteSupervisorId?: mongoose.Schema.Types.ObjectId | null;
    /** Guard create: default Site Management for later assignment resolution. */
    defaultSiteManagementId?: mongoose.Schema.Types.ObjectId | null;
    assignToUserIds?: mongoose.Schema.Types.ObjectId[];
    assignmentNotes?: string | null;
    reminderCount?: number;
    assignedAt?: Date | null;
    lastReminderAt?: Date | null;
    escalatedAt?: Date | null;
    approvedAt?: Date | null;
    resolved?: {
        isResolved: boolean;
        resolvedAt: Date | null;
        resolvedBy: mongoose.Schema.Types.ObjectId | null;
    };
    history?: SupportTicketHistoryEntry[];
    createdAt?: Date;
    updatedAt?: Date;
}

const supportTicketHistoryEntrySchema = new Schema<SupportTicketHistoryEntry>(
    {
        actionBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        actionAssign: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        actionAssignUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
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
            default: SupportTicketReviewStatus.PENDING_REVIEW,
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
        assignToSiteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        assignToSiteSupervisorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        defaultSiteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        assignToUserIds: {
            type: [{ type: mongoose.Schema.Types.ObjectId, ref: AppStatic.modelConstants.UserModel }],
            default: [],
        },
        assignmentNotes: { type: String, default: null },
        reminderCount: { type: Number, default: 0 },
        assignedAt: { type: Date, default: null },
        lastReminderAt: { type: Date, default: null },
        escalatedAt: { type: Date, default: null },
        approvedAt: { type: Date, default: null },
        resolved: {
            isResolved: { type: Boolean, default: false },
            resolvedAt: { type: Date, default: null },
            resolvedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: AppStatic.modelConstants.UserModel,
                default: null,
            },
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
supportTicketSchema.index({ userId: 1 });
supportTicketSchema.index({ assignToRoleId: 1 });
supportTicketSchema.index({ assignToSiteManagementId: 1 });
supportTicketSchema.index({ assignToSiteSupervisorId: 1 });
supportTicketSchema.index({ defaultSiteManagementId: 1 }); 

export const SupportTicket = model<SupportTicketSchemaTypes>(
    AppStatic.modelConstants.SupportTicketModel,
    supportTicketSchema
);
