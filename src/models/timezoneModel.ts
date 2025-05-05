import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface timezoneModelDoc {
    name: string; // Full label e.g. (GMT+0:00) Africa/Abidjan (Greenwich Mean Time)
    value: string; // Optional raw value like 'Africa/Abidjan'
    isActive: number;
    isDeleted: number;
}

const timezoneModelSchema = new Schema<timezoneModelDoc>({
    name: { type: String, required: true, trim: true },
    value: { type: String, trim: true },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true });

export const Timezone = model<timezoneModelDoc>(AppStatic.modelConstants.TimezoneModel, timezoneModelSchema);
