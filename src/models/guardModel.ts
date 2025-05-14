import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export interface guardModelDoc {
    user: mongoose.ObjectId;
    gender: string;
    dateOfBirth: Date;
    height: string;
    weight: string;
    language: string;
    guardType: mongoose.ObjectId;
    joinDate: Date;
    guardDocument: string;
    notes: string;
}

const guardModelSchema = new Schema<guardModelDoc>(
    {
        user: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true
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
        guardDocument: { type: String },
        notes: { type: String },
    },
    { timestamps: true }
);

export const Guard = model<guardModelDoc>(
    AppStatic.modelConstants.GuardModel,
    guardModelSchema
);
