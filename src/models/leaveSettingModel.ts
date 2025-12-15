import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface LeaveSetting extends Document {
    user: mongoose.Types.ObjectId;
    annualPaidLeave: number;
    annualCompOffsLeave: number;
    annualFloaterLeave: number;
    createdAt: Date;
    updatedAt: Date;
}

const LeaveSettingSchema: Schema = new Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        annualPaidLeave: {
            type: Number,
            default: 0,
        },
        annualCompOffsLeave: {
            type: Number,
            default: 0,
        },
        annualFloaterLeave: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
    }
);

export const LeaveSetting = model<LeaveSetting>(
    AppStatic.modelConstants.LeaveSettingModal,
    LeaveSettingSchema
);
