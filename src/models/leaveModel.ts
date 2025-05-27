import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { LeaveType, LeaveStatus, LeaveDurationType } from "../utils/enum";

export interface leaveModelDoc {
    userId: mongoose.Types.ObjectId;
    leaveType: number;
    startDate: Date;
    endDate: Date;
    totalDays: number;
    durationType: number;
    reason: string;
    status: number;
    approvedBy?: mongoose.Types.ObjectId;
    approvedAt?: Date;
    rejectionReason?: string;
    attachments?:[];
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
        startDate: {
            type: Date,
        },
        endDate: {
            type: Date,
        },
        totalDays: {
            type: Number,
            required: true,
        },
        durationType: {
            type: Number,
            enum: LeaveDurationType,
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
        attachments: [{
            type: String,
            default: [],
        }],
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