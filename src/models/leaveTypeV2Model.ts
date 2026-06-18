import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface AdvanceNoticeDay {
    leaveDays: number;
    applyBeforeDays: number;
}

export interface LeaveTypeV2Doc {
    company: mongoose.Types.ObjectId;
    policy: mongoose.Types.ObjectId;
    leaveName: string;
    leaveCode: string;
    status: "active" | "inactive";
    paidType: "paid" | "unpaid";
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
}

const advanceNoticeDaySchema = new Schema<AdvanceNoticeDay>(
    {
        leaveDays: {
            type: Number,
            required: true,
            min: 0.5,
        },
        applyBeforeDays: {
            type: Number,
            required: true,
            min: 1,
        },
    },
    { _id: false }
);

const leaveTypeV2Schema = new Schema<LeaveTypeV2Doc>(
    {
        company: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        policy: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.LeavePolicyV2Model,
            required: true,
        },
        leaveName: {
            type: String,
            required: true,
            trim: true,
        },
        leaveCode: {
            type: String,
            required: true,
            uppercase: true,
            maxlength: 10,
            validate: {
                validator: (val: string) => /^[A-Z]+$/.test(val),
                message: "leavePolicy1.leave_code_invalid",
            },
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
        },
        paidType: {
            type: String,
            enum: ["paid", "unpaid"],
            required: true,
        },
        eligibleAfterDays: {
            type: Number,
            required: true,
            min: 0,
        },
        numberOfDaysPerYear: {
            type: Number,
            required: true,
            min: 1,
            max: 100,
        },
        carryForwardDays: {
            type: Number,
            default: 0,
            min: 0,
        },
        medicalDocumentRequired: {
            type: Boolean,
            default: false,
        },
        advanceNoticeRequired: {
            type: Boolean,
            default: false,
        },
        advanceNoticeDays: {
            type: [advanceNoticeDaySchema],
            default: [],
        },
    },
    { timestamps: true }
);

leaveTypeV2Schema.index({ company: 1, policy: 1, leaveCode: 1 });

export const LeaveTypeV2 = model<LeaveTypeV2Doc>(
    AppStatic.modelConstants.LeaveTypeV2Model,
    leaveTypeV2Schema
);
