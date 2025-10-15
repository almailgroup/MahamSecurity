import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface instructionModelDoc {
    company: mongoose.ObjectId;
    site: mongoose.ObjectId;
    title: string;
    description: string;
    isActive: number;
    isDeleted: number;
}

const instructionModelSchema = new Schema<instructionModelDoc>(
    {
        company: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        site: {
            type: mongoose.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        title: { type: String },
        description: { type: String },
        isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> In-Active" },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const Instruction = model<instructionModelDoc>(
    AppStatic.modelConstants.InstructionModel,
    instructionModelSchema
);
