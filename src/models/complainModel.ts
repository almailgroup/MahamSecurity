import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
    ComplainAssignType,
    ComplainReviewStatus,
    ComplainStatus,
    ComplainType,
    ComplainPriority,
} from "../utils/enum";

export interface complainModelDoc {
    userId: mongoose.Schema.Types.ObjectId;
    complainNumber?: string;
    complainType: number;
    companyId?: mongoose.Schema.Types.ObjectId | null;
    assignType?: number | null;
    assignToRoleId?: mongoose.Schema.Types.ObjectId | null;
    /** Assigned Site Management user (on approve/reassign to Site Manager). */
    assignToSiteManagementId?: mongoose.Schema.Types.ObjectId | null;
    /** Assigned Site Supervisor user (on approve/reassign to Site Supervisor). */
    assignToSiteSupervisorId?: mongoose.Schema.Types.ObjectId | null;
    /** Guard create: default Site Management for later assignment resolution. */
    defaultSiteManagementId?: mongoose.Schema.Types.ObjectId | null;
    assignToUserIds?: mongoose.Schema.Types.ObjectId[];
    subject: string;
    description: string;
    priority?: number;
    status?: number;
    reviewStatus?: number;
    isDeleted: number;
    reply?: string;
    resolvedAt?: Date | null;
    resolvedBy?: mongoose.Schema.Types.ObjectId | null;
    escalatedAt?: Date | null;
    approvedAt?: Date | null;
    assignedAt?: Date | null;
    lastReminderAt?: Date | null;
    assignmentNotes?: string | null;
}

const complainModelSchema = new Schema<complainModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
            index: true,
        },
        assignType: {
            type: Number,
            enum: ComplainAssignType,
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
        complainNumber: {
            type: String,
            unique: true,
            sparse: true,
            trim: true,
        },
        complainType: {
            type: Number,
            enum: [
                ComplainType.GUARD,
                ComplainType.SITE_MANAGEMENT,
                ComplainType.SITE_SUPERVISOR,
            ],
            required: true,
            index: true,
        },
        resolvedAt: { type: Date, default: null },
        resolvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        escalatedAt: { type: Date, default: null },
        approvedAt: { type: Date, default: null },
        assignedAt: { type: Date, default: null },
        lastReminderAt: { type: Date, default: null },
        subject: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        priority: {
            type: Number,
            enum: [ComplainPriority.LOW, ComplainPriority.MEDIUM, ComplainPriority.HIGH, ComplainPriority.URGENT],
            default: ComplainPriority.MEDIUM,
            index: true,
        },
        status: { type: Number, enum: ComplainStatus, default: ComplainStatus.PENDING },
        reviewStatus: {
            type: Number,
            default: ComplainReviewStatus.PENDING_REVIEW,
            enum: ComplainReviewStatus,
        },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
        reply: { type: String, default: null },
        assignmentNotes: { type: String, default: null, trim: true },
    },
    { timestamps: true }
);

complainModelSchema.index({ assignToRoleId: 1 });
complainModelSchema.index({ assignToSiteManagementId: 1 });
complainModelSchema.index({ assignToSiteSupervisorId: 1 });
complainModelSchema.index({ defaultSiteManagementId: 1 });
complainModelSchema.index({ userId: 1 });
complainModelSchema.index({ status: 1 });

export const complain = model<complainModelDoc>(
    AppStatic.modelConstants.ComplainModel,
    complainModelSchema
);
