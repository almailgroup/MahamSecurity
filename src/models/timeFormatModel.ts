import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface timeFormatModelDoc {
    format: string; // E.g. "10:07 AM", "10:07", "10:07 am"
    isActive: number;
    isDeleted: number;
}

const timeFormatModelSchema = new Schema<timeFormatModelDoc>({
    format: { type: String, required: true, trim: true },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true });

export const TimeFormat = model<timeFormatModelDoc>(AppStatic.modelConstants.TimeFormatModel, timeFormatModelSchema);
