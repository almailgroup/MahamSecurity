import mongoose, { Schema, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

interface shiftingModelDoc {
    companyId: mongoose.ObjectId;
    siteManagementId: mongoose.ObjectId;
    createdBy: mongoose.ObjectId;
    shiftName: string;
    startTime: string; // "HH:mm"
    endTime: string; // "HH:mm"
    description?: string;
    isActive?: number;
    isDeleted: number;
}

const shiftingModelSchema = new Schema<shiftingModelDoc>(
    {
        companyId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.CompanyModel,
            required: true,
        },
        siteManagementId: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        createdBy: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        shiftName: {
            type: String,
            required: true,
        },
        startTime: { type: String, required: true }, // "HH:mm"
        endTime: { type: String, required: true }, // "HH:mm"
        description: { type: String, required: false },
        isActive: {
            type: Number,
            default: 1,
            comment: "1 -> Active | 2 -> In-Active",
        },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

// Unique per site only for active rows (soft-deleted rows must not block the same name).
shiftingModelSchema.index(
  { siteManagementId: 1, shiftName: 1 },
  { unique: true, partialFilterExpression: { isDeleted: { $eq: 0 } } }
);

export const Shifting = model<shiftingModelDoc>(
    AppStatic.modelConstants.ShiftingModel,
    shiftingModelSchema
);
