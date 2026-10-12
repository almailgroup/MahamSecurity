import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { AccountDeleteRequestStatus } from "../utils/enum";

export interface AccountDeleteRequestDoc {
    userId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    siteManagementId?: mongoose.Types.ObjectId | null;
    siteSupervisorIds: mongoose.Types.ObjectId[];
    accountDeleteReason: string | null;
    companyStatus: number;
    companyRejectReason?: string | null;

    /** Site Supervisor action status */
    siteStatus: number;
    siteRejectReason?: string | null;

    status: number;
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
        siteSupervisorIds: {
            type: [{ type: mongoose.Schema.Types.ObjectId, ref: AppStatic.modelConstants.UserModel }],
            default: [],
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
        siteRejectReason: {
            type: String,
            default: null,
            trim: true,
        },

        status: {
            type: Number,
            enum: AccountDeleteRequestStatus,
            default: AccountDeleteRequestStatus.PENDING,
        },
        isDeleted: {
            type: Number,
            default: 0, // 0: not deleted, 1: deleted
        },
    },
    { timestamps: true }
);

accountDeleteRequestSchema.index({ siteManagementId: 1, siteStatus: 1, isDeleted: 1 });
accountDeleteRequestSchema.index({ siteSupervisorIds: 1, siteStatus: 1, isDeleted: 1 });

export const AccountDeleteRequest = model<AccountDeleteRequestDoc>(
    AppStatic.modelConstants.AccountDeleteRequestModel,
    accountDeleteRequestSchema
);
