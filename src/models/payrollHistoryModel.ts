import mongoose, { Document, model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface BankDetails {
    accountNumber: string;
    accountHolderName: string;
    bankName: string;
    swiftCode: string;
}

export interface PayrollHistory extends Document {
    payrollSetting: mongoose.Types.ObjectId;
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

const PayrollHistorySchema = new Schema<PayrollHistory>(
    {
        payrollSetting: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.PayrollSettingModal,
            required: true,
        },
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
        effectedDate: {
            type: Date,
        },
    },
    {
        timestamps: true,
    }
);

export const PayrollHistory = model<PayrollHistory>(
    AppStatic.modelConstants.PayrollHistoryModel,
    PayrollHistorySchema
);
