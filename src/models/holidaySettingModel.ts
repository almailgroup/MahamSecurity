import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface HolidaySetting extends Document {
    user: mongoose.Types.ObjectId;
    title: String;
    date: Date;
    isDeleted: number;
    createdAt: Date;
    updatedAt: Date;
}

const HolidaySettingSchema: Schema = new Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        title: {
            type: String,
        },
        date: {
            type: Date,
        },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    {
        timestamps: true,
    }
);

export const HolidaySetting = model<HolidaySetting>(
    AppStatic.modelConstants.HolidaySettingModal,
    HolidaySettingSchema
);
