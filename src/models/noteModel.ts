import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface notedModelDoc {
    userId: mongoose.Types.ObjectId;
    title: string;
    description: string;
    date: Date;
    isDeleted: number;
}

const notedModelSchema = new Schema<notedModelDoc>(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: AppStatic.modelConstants.UserModel,
            required: true,
        },
        title: { type: String, trim: true },
        description: { type: String },
        date: { type: Date },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const Note = model<notedModelDoc>(AppStatic.modelConstants.Note, notedModelSchema);
