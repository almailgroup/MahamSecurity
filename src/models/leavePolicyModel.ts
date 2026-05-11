import mongoose, { Schema, Document, model } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { LeaveType } from "../utils/enum";

export interface LeavePolicy extends Document {
    user: mongoose.Types.ObjectId;
    leaveType: number;
    description: string;
    en: { description: string };
    ar: { description: string };
    hi: { description: string };
    ur: { description: string };
    createdAt: Date;
    updatedAt: Date;
}

const leavePolicySchema = new Schema<LeavePolicy>(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        leaveType: {
            type: Number,
            enum: LeaveType,
        },
        description: { type: String },
        en: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
        ar: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
        hi: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
        ur: {
            description: {
                type: mongoose.Schema.Types.String,
                require: false,
            },
        },
    },
    {
        timestamps: true,
    }
);

export const LeavePolicy = model<LeavePolicy>(
    AppStatic.modelConstants.LeavePolicyModal,
    leavePolicySchema
);
