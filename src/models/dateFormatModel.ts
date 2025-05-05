import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface dateFormatModelDoc {
    format: string; // E.g. "May 05,2025", "25-05-05"
    isActive: number;
    isDeleted: number;
}

const dateFormatModelSchema = new Schema<dateFormatModelDoc>({
    format: { type: String, required: true, trim: true },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true });

export const DateFormat = model<dateFormatModelDoc>(AppStatic.modelConstants.DateFormatModel, dateFormatModelSchema);
