import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface GuardTypeModelDoc {
    company: mongoose.ObjectId;
    title: string;
    isActive: number;
    isDeleted: number;
}

const guardTypeModelSchema = new Schema<GuardTypeModelDoc>(
    {
        company: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        title: { type: String, trim: true },
        isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> In-Active" },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const GuardType = model<GuardTypeModelDoc>(
    AppStatic.modelConstants.GuardTypeModel,
    guardTypeModelSchema
);
