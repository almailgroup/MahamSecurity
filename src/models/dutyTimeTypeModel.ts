import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface dutyTimeTypeModelDoc {
    title: string;
    isActive: number;
    isDeleted: number;
    startTime: string;
    endTime: string;
}

const dutyTimeTypeModelSchema = new Schema<dutyTimeTypeModelDoc>({
    title: { type: String, trim: true }, // Morning/Night
    startTime: { type: String },
    endTime: { type: String },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true })

export const DutyTimeType = model<dutyTimeTypeModelDoc>(AppStatic.modelConstants.DutyTimeTypeModel, dutyTimeTypeModelSchema)