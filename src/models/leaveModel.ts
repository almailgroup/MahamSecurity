import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { LeaveType, LeaveStatus, LeaveDurationType } from "../utils/enum";

export interface leaveModelDoc {
    userId: mongoose.Types.ObjectId;
    leaveType: number;
    leaveDate: {
        startDate: Date;
        endDate: Date;
        durationType: number;
    };
    totalDays: number;
    reason: string;
    status: number;
    approvedBy?: mongoose.Types.ObjectId;
    approvedAt?: Date;
    rejectionReason?: string;
    attachments?: [];
    isDeleted: number;
}

const leaveModelSchema = new Schema<leaveModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        leaveType: {
            type: Number,
            enum: LeaveType,
        },
        leaveDate: {
            startDate: {
                type: Date,
            },
            endDate: {
                type: Date,
            },
            durationType: {
                type: Number,
                enum: LeaveDurationType,
            },
        },
        totalDays: {
            type: Number,
            required: true,
        },
        reason: {
            type: String,
        },
        status: {
            type: Number,
            enum: LeaveStatus,
            default: LeaveStatus.PENDING,
        },
        approvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        approvedAt: {
            type: Date,
            default: null,
        },
        rejectionReason: {
            type: String,
            default: null,
        },
        isDeleted: {
            type: Number,
            default: 0,
            comment: "0 -> No | 1 -> Yes",
        },
    },
    { timestamps: true }
);

export const Leave = model<leaveModelDoc>(
    AppStatic.modelConstants.LeaveModel,
    leaveModelSchema
);