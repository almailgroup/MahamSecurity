import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { CompanyLeavePaidType, CompanyLeaveYearType } from "../utils/enum";
import { AdvanceNoticeDay } from "./companyLeaveTypeModel";

export interface GuardLeaveBalanceSnapshot {
    companyLeaveTypeId: mongoose.Types.ObjectId;
    leaveName: string;
    leaveCode: string;
    leaveType: CompanyLeavePaidType;
    allocatedDays: number;
    takenDays: number;
    carryForwardDays: number;
    eligibleAfterDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
}

export interface GuardLeavePolicyAssignmentDoc {
    _id: mongoose.Types.ObjectId;
    assigneeId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    policyId: mongoose.Types.ObjectId;
    policyName: string;
    leaveYearType: CompanyLeaveYearType;
    financialYearStart?: Date;
    financialYearEnd?: Date;
    effectiveFrom: Date;
    effectiveTo?: Date | null;
    isActive: boolean;
    leaveBalances: GuardLeaveBalanceSnapshot[];
    previousAssignmentId?: mongoose.Types.ObjectId | null;
    /** Idempotency key for year-end reset cron, e.g. calendar:2027 */
    yearPeriodKey?: string | null;
}

const advanceNoticeDaySchema = new Schema<AdvanceNoticeDay>(
    {
        leaveDays: { type: Number, required: true, min: 0.5 },
        applyBeforeDays: { type: Number, required: true, min: 1 },
    },
    { _id: false }
);

const guardLeaveBalanceSchema = new Schema<GuardLeaveBalanceSnapshot>(
    {
        companyLeaveTypeId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyLeaveTypeModel,
            required: true,
        },
        leaveName: { type: String, required: true, trim: true },
        leaveCode: { type: String, required: true, uppercase: true, trim: true },
        leaveType: {
            type: Number,
            enum: Object.values(CompanyLeavePaidType).filter((v) => typeof v === "number"),
            required: true,
        },
        allocatedDays: { type: Number, required: true, min: 0 },
        takenDays: { type: Number, default: 0, min: 0 },
        carryForwardDays: { type: Number, default: 0, min: 0 },
        eligibleAfterDays: { type: Number, default: 0, min: 0 },
        medicalDocumentRequired: { type: Boolean, default: false },
        advanceNoticeRequired: { type: Boolean, default: false },
        advanceNoticeDays: { type: [advanceNoticeDaySchema], default: [] },
    },
    { _id: false }
);

const guardLeavePolicyAssignmentSchema = new Schema<GuardLeavePolicyAssignmentDoc>(
    {
        assigneeId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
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
        policyName: { type: String, required: true, trim: true },
        leaveYearType: {
            type: Number,
            enum: CompanyLeaveYearType,
            required: true,
        },
        financialYearStart: { type: Date },
        financialYearEnd: { type: Date },
        effectiveFrom: { type: Date, required: true },
        effectiveTo: { type: Date, default: null },
        isActive: { type: Boolean, default: true },
        leaveBalances: { type: [guardLeaveBalanceSchema], default: [] },
        previousAssignmentId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardLeavePolicyAssignmentModel,
            default: null,
        },
        yearPeriodKey: {
            type: String,
            default: null,
            trim: true,
        },
    },
    { timestamps: true }
);

guardLeavePolicyAssignmentSchema.index({ assigneeId: 1, isActive: 1 });
guardLeavePolicyAssignmentSchema.index({ assigneeId: 1, effectiveFrom: -1 });
guardLeavePolicyAssignmentSchema.index({ assigneeId: 1, yearPeriodKey: 1 });

export const GuardLeavePolicyAssignment = model<GuardLeavePolicyAssignmentDoc>(
    AppStatic.modelConstants.GuardLeavePolicyAssignmentModel,
    guardLeavePolicyAssignmentSchema
);
