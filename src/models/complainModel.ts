import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { ComplainStatus, ComplainType, UserType } from "../utils/enum";

export interface complainModelDoc {
    userId: mongoose.Schema.Types.ObjectId;
    complainNumber?: string;
    complainType: number; // ComplainType.GUARD (1) | ComplainType.SITE (2)
    assignTo?: mongoose.Schema.Types.ObjectId | null;
    assignType?: number | null; // UserType.COMPANY or UserType.SUPERVISOR
    subject: string;
    description: string;
    status?: number;
    isDeleted: number;
    reply?: string;
    resolvedAt?: Date | null;
    resolvedBy?: mongoose.Schema.Types.ObjectId | null;
    escalatedAt?: Date | null;
}

const complainModelSchema = new Schema<complainModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        assignTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        assignType: {
            type: Number,
            enum: [UserType.COMPANY, UserType.SUPERVISOR],
            default: null,
        },
        complainNumber: {
            type: String,
            unique: true,
            sparse: true,
            trim: true,
        },
        complainType: {
            type: Number,
            enum: [ComplainType.GUARD, ComplainType.SITE],
            required: true,
            index: true,
        },
        resolvedAt: { type: Date, default: null },
        resolvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            default: null,
        },
        escalatedAt: { type: Date, default: null },
        subject: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        status: { type: Number, enum: ComplainStatus },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
        reply: { type: String, default: null },
    },
    { timestamps: true }
);

export const complain = model<complainModelDoc>(
    AppStatic.modelConstants.ComplainModel,
    complainModelSchema
);
