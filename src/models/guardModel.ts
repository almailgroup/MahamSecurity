import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface guardModelDoc {
    user: mongoose.ObjectId;
    addedBy?: mongoose.ObjectId;
    gender: string;
    dateOfBirth: Date;
    height: string;
    weight: string;
    language: string;
    guardType: mongoose.ObjectId;
    joinDate: Date;
    notes: string;
    guardNumber: string;
    selfieReminderInterval?: number;
}

const guardModelSchema = new Schema<guardModelDoc>(
    {
        user: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        addedBy: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
        },
        gender: { type: String, enum: ["male", "female", "other"] },
        dateOfBirth: { type: Date },
        height: { type: String },
        weight: { type: String },
        language: { type: String },
        guardType: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.GuardTypeModel,
        },
        joinDate: { type: Date },
        notes: { type: String },
        guardNumber: {
            type: String,
            unique: true,
            required: true,
        },
        selfieReminderInterval: {
            type: Number,
            default: null,
        },
    },
    { timestamps: true }
);

guardModelSchema.index({ user: 1 });
guardModelSchema.index({ guardType: 1 });

export const Guard = model<guardModelDoc>(AppStatic.modelConstants.GuardModel, guardModelSchema);
