import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface CompanyLeavePolicyDoc {
    companyId: mongoose.Types.ObjectId;
    policyName: string;
    leaveYearType: "calendar" | "financial" | "anniversary";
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
            type: String,
            enum: ["calendar", "financial", "anniversary"],
            required: true,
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
companyLeavePolicySchema.index({ companyId: 1, leaveYearType: 1 });

export const CompanyLeavePolicy = model<CompanyLeavePolicyDoc>(
    AppStatic.modelConstants.CompanyLeavePolicyModel,
    companyLeavePolicySchema
);
