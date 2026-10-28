import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { AccountDeleteRequestStatus } from "../utils/enum";

export interface AccountDeleteRequestDoc {
    userId: mongoose.Types.ObjectId;
    companyId?: mongoose.Types.ObjectId | null;
    siteManagementId?: mongoose.Types.ObjectId | null;
    /** UserType of the requester at create time */
    requesterUserType?: number | null;
    accountDeleteReason: string | null;
    companyStatus: number;
    companyActionBy?: mongoose.Types.ObjectId | null;
    companyRejectReason?: string | null;

    /** Site Supervisor action status */
    siteStatus: number;
    siteActionBy?: mongoose.Types.ObjectId | null;
    siteRejectReason?: string | null;

    /** Admin action status (Company / Sub-admin requests) */
    adminStatus?: number | null;
    adminActionBy?: mongoose.Types.ObjectId | null;
    adminRejectReason?: string | null;

    status: number;
    escalatedAt?: Date | null;
    isDeleted: number;
    createdAt?: Date;
    updatedAt?: Date;
}

const accountDeleteRequestSchema = new Schema<AccountDeleteRequestDoc>(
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
        },
        siteManagementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        requesterUserType: {
            type: Number,
            default: null,
        },
        accountDeleteReason: {
            type: String,
            default: null,
            trim: true,
        },
        companyStatus: {
            type: Number,
            enum: AccountDeleteRequestStatus,
            default: AccountDeleteRequestStatus.PENDING,
        },
        companyActionBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        companyRejectReason: {
            type: String,
            default: null,
            trim: true,
        },
        siteStatus: {
            type: Number,
            enum: AccountDeleteRequestStatus,
            default: AccountDeleteRequestStatus.PENDING,
        },
        siteActionBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        siteRejectReason: {
            type: String,
            default: null,
            trim: true,
        },
        adminStatus: {
            type: Number,
            enum: AccountDeleteRequestStatus,
            default: null,
        },
        adminActionBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        adminRejectReason: {
            type: String,
            default: null,
            trim: true,
        },
        status: {
            type: Number,
            enum: AccountDeleteRequestStatus,
            default: AccountDeleteRequestStatus.PENDING,
        },
        escalatedAt: {
            type: Date,
            default: null,
        },
        isDeleted: {
            type: Number,
            default: 0, // 0: not deleted, 1: deleted
        },
    },
    { timestamps: true }
);

accountDeleteRequestSchema.index({ siteManagementId: 1, siteStatus: 1, isDeleted: 1 });
accountDeleteRequestSchema.index({ adminStatus: 1, requesterUserType: 1, isDeleted: 1 });
accountDeleteRequestSchema.index({ companyId: 1, companyStatus: 1, siteStatus: 1, isDeleted: 1 });

export const AccountDeleteRequest = model<AccountDeleteRequestDoc>(
    AppStatic.modelConstants.AccountDeleteRequestModel,
    accountDeleteRequestSchema
);
