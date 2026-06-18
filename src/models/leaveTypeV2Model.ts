import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { LeaveTypeV2LeaveType, LeaveTypeV2Status } from "../utils/enum";

export interface AdvanceNoticeDay {
    leaveDays: number;
    applyBeforeDays: number;
}

export interface LeaveTypeV2Doc {
    companyId: mongoose.Types.ObjectId;
    policyId: mongoose.Types.ObjectId;
    leaveName: string;
    leaveCode: string;
    status: LeaveTypeV2Status;
    leaveType: LeaveTypeV2LeaveType;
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
        companyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        policyId: {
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
            type: Number,
            enum: Object.values(LeaveTypeV2Status).filter((value) => typeof value === "number"),
            default: LeaveTypeV2Status.ACTIVE,
        },
        leaveType: {
            type: Number,
            enum: Object.values(LeaveTypeV2LeaveType).filter((value) => typeof value === "number"),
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

leaveTypeV2Schema.index({ companyId: 1, policyId: 1, leaveCode: 1 });

export const LeaveTypeV2 = model<LeaveTypeV2Doc>(
    AppStatic.modelConstants.LeaveTypeV2Model,
    leaveTypeV2Schema
);
