import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { UserType } from "../utils/enum";

export interface guardModelDoc {
    user: mongoose.ObjectId;
    name: string;
    email: string;
    mobile: string;
    profileImage: string;
    gender: string;
    dateOfBirth: Date;
    height: string;
    weight: string;
    language: string;
    guardType: mongoose.ObjectId;
    joinDate: Date;
    guardDocument: string;
    city: string;
    state: string;
    country: string;
    zipcode: string;
    address: string;
    notes: string;
    isDeleted: number;
}

const guardModelSchema = new Schema<guardModelDoc>(
    {
        user: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true
        },
        name: { type: String },
        email: { type: String },
        mobile: { type: String },
        profileImage: { type: String },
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
        city: { type: String },
        state: { type: String },
        country: { type: String },
        zipcode: { type: String },
        address: { type: String },
        notes: { type: String },
        isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },

    },
    { timestamps: true }
);

export const Guard = model<guardModelDoc>(
    AppStatic.modelConstants.GuardModel,
    guardModelSchema
);
