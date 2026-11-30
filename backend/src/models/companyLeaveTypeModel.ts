import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { CompanyLeavePaidType, CompanyLeaveTypeStatus } from "../utils/enum";

export interface AdvanceNoticeDay {
    leaveDays: number;
    applyBeforeDays: number;
}

export interface CompanyLeaveTypeDoc {
    companyId: mongoose.Types.ObjectId;
    policyId: mongoose.Types.ObjectId;
    leaveName: string;
    leaveCode: string;
    status: CompanyLeaveTypeStatus;
    leaveType: CompanyLeavePaidType;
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

const companyLeaveTypeSchema = new Schema<CompanyLeaveTypeDoc>(
    {
        companyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        policyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyLeavePolicyModel,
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
            enum: Object.values(CompanyLeaveTypeStatus).filter((value) => typeof value === "number"),
            default: CompanyLeaveTypeStatus.ACTIVE,
        },
        leaveType: {
            type: Number,
            enum: Object.values(CompanyLeavePaidType).filter((value) => typeof value === "number"),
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
            max: 365,
        },
        carryForwardDays: {
            type: Number,
            default: 0,
            min: 0,
            max: 365,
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

companyLeaveTypeSchema.index({ companyId: 1, policyId: 1, leaveCode: 1 });

export const CompanyLeaveType = model<CompanyLeaveTypeDoc>(
    AppStatic.modelConstants.CompanyLeaveTypeModel,
    companyLeaveTypeSchema
);
