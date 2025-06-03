import mongoose, { Document, model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface BankDetails {
    accountNumber: string;
    accountHolderName: string;
    bankName: string;
    swiftCode: string;
}

export interface PayrollSetting extends Document {
    guard: mongoose.Types.ObjectId;
    company: mongoose.Types.ObjectId;
    basicWage: number;
    grossWage: number;
    netWage: number;
    hourlyWage: number;
    overTimeWage: number; // hHurlyWage Multiplier for overtime (e.g., 1.5 for 150%)
    pfContribution: number;
    pfContributionType: 1 | 2; // 1 = flat, 2 = percentage
    bankDetails: BankDetails;
    notes?: string;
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
        guard: {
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
        hourlyWage: {
            type: Number,
        },
        overTimeWage: {
            type: Number,
            default: 1,
        },
        pfContribution: {
            type: Number,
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

// Add compound index for guard-specific payroll settings
PayrollSettingSchema.index(
    { guard: 1, company: 1},
    { unique: true }
);

export const PayrollSetting = model<PayrollSetting>(
    AppStatic.modelConstants.PayrollSettingModal,
    PayrollSettingSchema
);
