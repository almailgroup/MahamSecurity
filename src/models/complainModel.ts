import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import { ComplainStatus } from "../utils/enum";

export interface complainModelDoc {
    userId: mongoose.Schema.Types.ObjectId;
    subject: string;
    description: string;
    status?: number;
    isDeleted: number;
    reply?: string;
}

const complainModelSchema = new Schema<complainModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        subject: { type: String },
        description: { type: String },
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
