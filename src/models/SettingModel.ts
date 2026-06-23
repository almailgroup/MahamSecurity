import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { SettingType } from "../utils/enum";
export interface Setting extends Document {
    companyId?: string;
    type: number;
    days: number;
    isDeleted: number;
    selfieReminderInterval: number;
    lateCheckInTime: number;
    earlyCheckInTime: number;
    earlyCheckOutTime: number;
    autoCheckoutAfterShiftMinutes: number;
    profileUpdateThreshold: number;
}

const SettingSchema: Schema = new Schema(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            required: true,
        },
        type: {
            type: Number,
            enum: SettingType,
        },
        days: {
            type: Number,
        },
        selfieReminderInterval: {
            type: Number,
            default: 240,
        },
        lateCheckInTime: {
            type: Number,
            default: 15,
        },
        earlyCheckInTime: {
            type: Number,
            default: 30,
        },
        earlyCheckOutTime: {
            type: Number,
            default: 15,
        },
        autoCheckoutAfterShiftMinutes: {
            type: Number,
            default: 120,
        },
        profileUpdateThreshold: {
            type: Number,
            default: 2880,
        },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    {
        timestamps: true,
    }
);

export const CompnaySetting = model<Setting>(
    AppStatic.modelConstants.CompnaySetting,
    SettingSchema
);
