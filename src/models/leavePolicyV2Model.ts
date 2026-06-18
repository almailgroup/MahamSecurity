import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface LeavePolicyV2Doc {
    companyId: mongoose.Types.ObjectId;
    policyName: string;
    leaveYearType: "calendar" | "financial" | "anniversary";
    financialYearStart?: Date;
    financialYearEnd?: Date;
}

const leavePolicyV2Schema = new Schema<LeavePolicyV2Doc>(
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

leavePolicyV2Schema.index({ companyId: 1, policyName: 1 });
leavePolicyV2Schema.index({ companyId: 1, leaveYearType: 1 });

export const LeavePolicyV2 = model<LeavePolicyV2Doc>(
    AppStatic.modelConstants.LeavePolicyV2Model,
    leavePolicyV2Schema
);
