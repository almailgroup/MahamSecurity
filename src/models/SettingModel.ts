import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { SettingType } from "../utils/enum";
export interface Setting extends Document {
    companyId?: string;
    type: number;
    days: number;
    isDeleted: number;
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
