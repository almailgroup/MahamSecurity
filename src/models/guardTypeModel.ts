import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface GuardTypeModelDoc {
    title: string;
    isActive: number;
    isDeleted: number;
}

const guardTypeModelSchema = new Schema<GuardTypeModelDoc>({
    title: { type: String, trim: true },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true })

export const GuardType = model<GuardTypeModelDoc>(AppStatic.modelConstants.GuardTypeModel, guardTypeModelSchema)