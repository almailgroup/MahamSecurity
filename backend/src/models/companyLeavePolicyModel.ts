import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { CompanyLeaveYearType, LeavePolicyApplicableFor } from "../utils/enum";
export interface CompanyLeavePolicyDoc {
    companyId: mongoose.Types.ObjectId;
    policyName: string;
    leaveYearType: CompanyLeaveYearType;
    applicableFor: LeavePolicyApplicableFor;
    financialYearStart?: Date;
    financialYearEnd?: Date;
}

const companyLeavePolicySchema = new Schema<CompanyLeavePolicyDoc>(
    {
        companyId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        policyName: {
            type: String,
            required: true,
            trim: true,
        },
        leaveYearType: {
            type: Number,
            enum: CompanyLeaveYearType,
            required: true,
        },
        applicableFor: {
            type: Number,
            enum: LeavePolicyApplicableFor,
            default: LeavePolicyApplicableFor.GUARD,
            comment: "1 -> Guard | 2 -> Site | 3 -> Both",
        },
        financialYearStart: {
            type: Date,
        },
        financialYearEnd: {
            type: Date,
        },
    },
    { timestamps: true }
);

companyLeavePolicySchema.index({ companyId: 1, policyName: 1 });
companyLeavePolicySchema.index({ companyId: 1, leaveYearType: 1, applicableFor: 1 });

export const CompanyLeavePolicy = model<CompanyLeavePolicyDoc>(
    AppStatic.modelConstants.CompanyLeavePolicyModel,
    companyLeavePolicySchema
);
