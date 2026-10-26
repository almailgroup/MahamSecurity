import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import {
    LeaveType,
    LeaveStatus,
    LeaveDurationType,
    LeaveApprovalStatus,
    LeaveCancelledByType,
} from "../utils/enum";

export interface leaveModelDoc {
    _id: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    leaveType: number;
    leaveDate: Array<{
        date: Date;
        durationType: number;
    }>;
    totalDays: number;
    reason: string;
    status: number;
    approvedBy?: mongoose.Types.ObjectId;
    approvedAt?: Date;
    rejectionReason?: string;
    attachments?: [];
    isDeleted: number;
    companyLeaveTypeId?: mongoose.Types.ObjectId;
    leaveCode?: string;
    guardLeaveAssignmentId?: mongoose.Types.ObjectId;
    siteStatus?: LeaveApprovalStatus;
    siteActionBy?: mongoose.Types.ObjectId;
    siteActionAt?: Date;
    siteRejectionReason?: string;
    escalatedAt?: Date | null;
    companyStatus?: LeaveApprovalStatus;
    companyActionBy?: mongoose.Types.ObjectId;
    companyActionAt?: Date;
    companyRejectionReason?: string;
    isCancelled?: boolean;
    cancelledBy?: mongoose.Types.ObjectId;
    cancelledAt?: Date;
    cancelReason?: string;
    cancelledByType?: LeaveCancelledByType;
    replacedByLeaveId?: mongoose.Types.ObjectId;
    replacedLeaveId?: mongoose.Types.ObjectId;
    lastReminderSentAt?: Date;
    reminderCount?: number;
    appliedBy?: mongoose.Types.ObjectId;
    appliedByType?: number;
    /** Set when the guard's leave policy is changed after this leave was approved. */
    isPolicyChanged?: boolean;
    policyChangedAt?: Date;
    previousLeavePolicyAssignmentId?: mongoose.Types.ObjectId;
    createdAt?: Date;
    updatedAt?: Date;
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
        leaveDate: [
            {
                date: {
                    type: Date,
                    required: true,
                },
                durationType: {
                    type: Number,
                    enum: LeaveDurationType,
                    required: true,
                },
            },
        ],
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
        companyLeaveTypeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyLeaveTypeModel,
            default: null,
        },
        leaveCode: {
            type: String,
            uppercase: true,
            trim: true,
            default: null,
        },
        guardLeaveAssignmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardLeavePolicyAssignmentModel,
            default: null,
        },
        siteStatus: {
            type: Number,
            enum: Object.values(LeaveApprovalStatus).filter((v) => typeof v === "number"),
            default: LeaveApprovalStatus.PENDING,
        },
        siteActionBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        siteActionAt: { type: Date, default: null },
        siteRejectionReason: { type: String, default: null },
        escalatedAt: { type: Date, default: null },
        companyStatus: {
            type: Number,
            enum: Object.values(LeaveApprovalStatus).filter((v) => typeof v === "number"),
            default: LeaveApprovalStatus.PENDING,
        },
        companyActionBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        companyActionAt: { type: Date, default: null },
        companyRejectionReason: { type: String, default: null },
        isCancelled: { type: Boolean, default: false },
        cancelledBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        cancelledAt: { type: Date, default: null },
        cancelReason: { type: String, default: null },
        cancelledByType: {
            type: Number,
            enum: Object.values(LeaveCancelledByType).filter((v) => typeof v === "number"),
            default: null,
        },
        replacedByLeaveId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.LeaveModel,
            default: null,
        },
        replacedLeaveId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.LeaveModel,
            default: null,
        },
        lastReminderSentAt: { type: Date, default: null },
        reminderCount: { type: Number, default: 0, min: 0 },
        appliedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        appliedByType: {
            type: Number,
            default: null,
        },
        isPolicyChanged: {
            type: Boolean,
            default: false,
        },
        policyChangedAt: {
            type: Date,
            default: null,
        },
        previousLeavePolicyAssignmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardLeavePolicyAssignmentModel,
            default: null,
        },
    },
    { timestamps: true }
);

leaveModelSchema.index({ userId: 1, companyStatus: 1, isCancelled: 1 });
leaveModelSchema.index({ companyStatus: 1, lastReminderSentAt: 1 });
leaveModelSchema.index({ siteStatus: 1, companyStatus: 1, isDeleted: 1, isCancelled: 1 });

export const Leave = model<leaveModelDoc>(AppStatic.modelConstants.LeaveModel, leaveModelSchema);
