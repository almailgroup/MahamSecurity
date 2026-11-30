import mongoose, { Document, model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface BankDetails {
    accountNumber: string;
    accountHolderName: string;
    bankName: string;
    swiftCode: string;
}

export interface PayrollSetting extends Document {
    assigneeId: mongoose.Types.ObjectId;
    company: mongoose.Types.ObjectId;
    basicWage: number;
    grossWage: number;
    netWage: number;
    pfContribution: number;
    pfContributionType: 1 | 2; // 1 = flat, 2 = percentage
    bankDetails: BankDetails;
    notes?: string;
    effectedDate: Date;
    createdAt: Date;
    updatedAt: Date;
}

const BankDetailsSchema = new Schema<BankDetails>({
    accountNumber: {
        type: String,
    },
    accountHolderName: {
        type: String,
    },
    bankName: {
        type: String,
    },
    swiftCode: {
        type: String,
    },
});

const PayrollSettingSchema = new Schema<PayrollSetting>(
    {
        assigneeId: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        company: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            required: true,
        },
        basicWage: {
            type: Number,
        },
        grossWage: {
            type: Number,
        },
        netWage: {
            type: Number,
        },
        pfContribution: {
            type: Number,
        },
        effectedDate: {
            type: Date,
            default: Date.now,
        },
        pfContributionType: {
            type: Number,
            enum: [1, 2],
            default: 2,
        },
        bankDetails: {
            type: BankDetailsSchema,
        },
        notes: {
            type: String,
        },
    },
    {
        timestamps: true,
    }
);

// Add compound index for assignee-specific payroll settings
PayrollSettingSchema.index(
  { assigneeId: 1, company: 1 },
  { unique: true, name: "unique_assigneeId_company" }
);

export const PayrollSetting = model<PayrollSetting>(
    AppStatic.modelConstants.PayrollSettingModal,
    PayrollSettingSchema
);
